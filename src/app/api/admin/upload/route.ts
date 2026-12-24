// ═══════════════════════════════════════════════════════════════════
// SECTION MAP (upload/route.ts)
// Helpers murni (sanitize, ICNS, ext map, scoping, error class) →
//   src/lib/media/uploadHelpers.ts (static import, module graph tidak berubah)
// Handler: POST (multipart → validate → transform → R2 → response),
//          DELETE (R2 delete dengan path guard)
// ═══════════════════════════════════════════════════════════════════
import { NextRequest, NextResponse } from 'next/server';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { SITE_ID } from '@/crud/shared/config';
import {
  assertKnownSite,
  resolveRequestSiteId,
  SiteContextError,
} from '@/lib/admin/siteRequestContext';
import {
  deleteFromR2,
  isR2StorageConfigured,
  uploadToR2,
} from '@/lib/r2Storage';
import { mediaDisabled } from '@/lib/api-response';
import {
  extractPngFromIcns,
  extractTemplateKeyFromFolder,
  extFromContentType,
  isModelUploadFolder,
  isPdfMagicBytes,
  isSafeUploadFolder,
  isWallpaperUploadFolder,
  parseTemplateFolder,
  resolveUploadTargetDir,
  sanitizeFilename,
  scopeUploadDirectory,
} from '@/lib/media/uploadHelpers';
import { requireTemplateEditorAccess } from '@/lib/templates/previewAccess';
import { getAdminSiteContext, ProjectQuotaError } from '@/lib/admin/projectSiteContext';
import {
  enforceSiteStorageQuotaUnlocked,
  withSiteQuotaLock,
} from '@/lib/product/siteStorageUsage';

// IMPORTANT: Keep this route timeout conservative. Large media should use
// direct-to-R2 upload instead of passing through the application runtime.
// Note: untuk wallpaper video besar, BackgroundUploadContext sudah pakai
// path direct-to-R2 (presign + PUT) yang bypass route ini sepenuhnya, jadi
// 60 detik di sini cukup untuk image/audio + poster JPG.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    if (!(await validateSiteMutationRequest(req, SITE_ID, { checkCsrf: true }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const siteId = await resolveRequestSiteId(req);
    if (!(await validateSiteMutationRequest(req, siteId, { checkCsrf: true }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawCustomFilename = searchParams.get('filename');
    const customFilename = sanitizeFilename(rawCustomFilename);
    if (rawCustomFilename && !customFilename) {
      return NextResponse.json(
        {
          error: 'Invalid filename. Use only alphanumeric characters, hyphens, and underscores.',
        },
        { status: 400 }
      );
    }

    const folderParam = searchParams.get('folder');
    if (folderParam && !isSafeUploadFolder(folderParam)) {
      return NextResponse.json({ error: 'Forbidden path' }, { status: 403 });
    }
    const parsedTemplateFolder = parseTemplateFolder(folderParam);
    if (parsedTemplateFolder.isTemplateFolder && !parsedTemplateFolder.templateKey) {
      return NextResponse.json({ error: 'Template folder tidak valid' }, { status: 400 });
    }

    if (!isR2StorageConfigured()) {
      // Deferred R2 (v1.3.78): 503 ramah tanpa membocorkan nama kunci env.
      return mediaDisabled();
    }

    await assertKnownSite(siteId);

    const scopedTemplateKey = extractTemplateKeyFromFolder(folderParam);
    if (scopedTemplateKey) {
      const templateDenied = await requireTemplateEditorAccess(siteId, scopedTemplateKey);
      if (templateDenied) return templateDenied;
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // Basic Validation
    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/svg+xml',
      'image/heic',
      'image/heif',
      'image/avif',
      'image/x-icns',
      'image/icns',
      'video/mp4',
      'video/webm',
      // Audio formats (used by music/audio uploads). Compressed server-side
      // to MP3 128k mono via `optimizeAudioForPortfolio`. WAV uploads can
      // shrink dramatically; already-encoded MP3 falls back to original
      // when re-encoding would not help.
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/wave',
      'audio/x-wav',
      'audio/ogg',
      'audio/webm',
      'audio/aac',
      'audio/mp4',
      'audio/x-m4a',
      'audio/flac',
      'application/pdf',
    ];

    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    const isIcnsFile = fileExtension === 'icns';
    const isPdfFile = fileExtension === 'pdf' || file.type === 'application/pdf';
    const isModelFolder = isModelUploadFolder(folderParam);
    const isModelFile = isModelFolder && (fileExtension === 'glb' || fileExtension === 'gltf');
    const isAcceptedMime =
      validTypes.includes(file.type) ||
      (isPdfFile &&
        (file.type === 'application/pdf' ||
          file.type === 'application/octet-stream' ||
          file.type === '')) ||
      (isIcnsFile &&
        (file.type === 'image/x-icns' ||
          file.type === 'image/icns' ||
          file.type === 'application/octet-stream' ||
          file.type === '')) ||
      (isModelFile &&
        (file.type === 'model/gltf-binary' ||
          file.type === 'model/gltf+json' ||
          file.type === 'application/octet-stream' ||
          file.type === 'application/json' ||
          file.type === ''));

    if (!isAcceptedMime) {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
    }

    const isWallpaperFolder = isWallpaperUploadFolder(folderParam);

    // Wallpaper-specific format restrictions.
    //
    // GIF tidak boleh untuk wallpaper desktop:
    //   - Animated GIF di-loop terus → distracting saat user kerja
    //     (window/dock di atas wallpaper). UX sangat buruk dan tidak
    //     bisa di-pause user.
    //   - File size GIF jauh lebih besar dari WebP/MP4 untuk content
    //     animasi serupa → ngikis bandwidth tanpa benefit.
    //   - Kalau admin mau wallpaper bergerak, jalur yang tepat adalah
    //     video (mp4/webm) yang sudah punya pipeline compress + poster.
    //
    // SVG juga di-reject di sini supaya konsisten — wallpaper desktop
    // bukan use case untuk vector logo/icon.
    if (isWallpaperFolder && (file.type === 'image/gif' || file.type === 'image/svg+xml')) {
      return NextResponse.json(
        {
          error:
            `Format ${file.type} tidak didukung untuk wallpaper desktop. ` +
            `Pakai JPG/PNG/WebP/AVIF/HEIC/HEIF untuk static image, ` +
            `atau MP4/WebM untuk animated wallpaper.`,
        },
        { status: 415 }
      );
    }

    // Server-side size ceilings. Keeping this hard cap server-side
    // (in addition to client validation) prevents bypasses via direct
    // /api/upload POST or DevTools tampering. Limits are picked to
    // match the dominant use case of each media type:
    //   - Image  : 30 MB. Sharp decode RGBA buffer is ~width*height*4
    //              bytes; 30 MB JPEG ≈ 30-40 megapixel ≈ 120-160 MB
    //              raw — fits in typical 1024 MB function memory with
    //              headroom for re-encode pipelines.
    //   - Video  : 60 MB. Match `MAX_WALLPAPER_FILE_SIZE` di
    //              WallpaperManager. /api/upload/presign juga punya
    //              200 MB ceiling sendiri tapi itu untuk direct-to-R2
    //              path; FormData-based upload di sini harus stricter.
    //   - Audio  : 25 MB. Cukup untuk satu trek musik (MP3/M4A) berdurasi
    //              normal; dipakai pemutar musik, bukan efek suara.
    //   - 3D     : 50 MB. Match `SpatialModelManager` (.glb / .gltf).
    const originalBuffer = Buffer.from(await file.arrayBuffer());
    let buffer: Buffer<ArrayBufferLike> = originalBuffer;
    let contentType = isPdfFile
      ? 'application/pdf'
      : isModelFile
        ? fileExtension === 'glb'
          ? 'model/gltf-binary'
          : 'model/gltf+json'
        : file.type;

    if (isPdfFile && !isPdfMagicBytes(originalBuffer)) {
      return NextResponse.json(
        { error: 'File PDF tidak valid. Pastikan berkas benar-benar berformat PDF.' },
        { status: 400 }
      );
    }

    if (isIcnsFile) {
      const extracted = extractPngFromIcns(originalBuffer);
      if (!extracted) {
        return NextResponse.json(
          { error: 'Gagal mengekstrak gambar dari file ICNS. Pastikan file ICNS valid.' },
          { status: 400 }
        );
      }
      buffer = extracted;
      if (
        extracted.length >= 3 &&
        extracted[0] === 0xff &&
        extracted[1] === 0xd8 &&
        extracted[2] === 0xff
      ) {
        contentType = 'image/jpeg';
      } else {
        contentType = 'image/png';
      }
    }

    const isVideoUpload = contentType.startsWith('video/');
    const isImageUpload = contentType.startsWith('image/');
    const isAudioUpload = contentType.startsWith('audio/');
    const isModelUpload = contentType.startsWith('model/');
    const isPdfUpload = contentType === 'application/pdf';

    const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
    const MAX_VIDEO_BYTES_FORMDATA = 60 * 1024 * 1024;
    const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
    const MAX_MODEL_BYTES = 50 * 1024 * 1024;
    const MAX_PDF_BYTES = 30 * 1024 * 1024;

    const currentSize = buffer.length;

    if (isPdfUpload && currentSize > MAX_PDF_BYTES) {
      return NextResponse.json(
        {
          error: `PDF ${(currentSize / 1024 / 1024).toFixed(1)} MB melewati batas ${MAX_PDF_BYTES / 1024 / 1024} MB.`,
        },
        { status: 413 }
      );
    }

    if (isImageUpload && currentSize > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          error: `Image ${(currentSize / 1024 / 1024).toFixed(1)} MB melewati batas ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`,
        },
        { status: 413 }
      );
    }
    if (isVideoUpload && currentSize > MAX_VIDEO_BYTES_FORMDATA) {
      return NextResponse.json(
        {
          error: `Video ${(currentSize / 1024 / 1024).toFixed(1)} MB melewati batas ${MAX_VIDEO_BYTES_FORMDATA / 1024 / 1024} MB untuk upload langsung. Pakai direct-to-R2 path untuk file besar.`,
        },
        { status: 413 }
      );
    }
    if (isAudioUpload && currentSize > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          error: `Audio ${(currentSize / 1024 / 1024).toFixed(1)} MB melewati batas ${MAX_AUDIO_BYTES / 1024 / 1024} MB.`,
        },
        { status: 413 }
      );
    }
    if (isModelUpload && currentSize > MAX_MODEL_BYTES) {
      return NextResponse.json(
        {
          error: `Model 3D ${(currentSize / 1024 / 1024).toFixed(1)} MB melewati batas ${MAX_MODEL_BYTES / 1024 / 1024} MB.`,
        },
        { status: 413 }
      );
    }

    const imageStats: {
      originalSize: number;
      optimizedSize: number;
      width?: number;
      height?: number;
    } | null = null;
    let audioStats: { originalSize: number; optimizedSize: number } | null = null;

    if (isAudioUpload) {
      // Cloudflare Workers cannot run FFmpeg. Preserve original audio bytes;
      // client/tooling-side optimization can be added later if needed.
      audioStats = {
        originalSize: originalBuffer.length,
        optimizedSize: originalBuffer.length,
      };
    }

    // Determine Name & Folder
    // Ekstensi diturunkan dari content-type yang sudah tervalidasi, bukan dari
    // nama file user (audit 2026-10-24): file `foto.html` berisi gambar tidak
    // boleh tersimpan sebagai `.html`, dan sebaliknya.
    const canonicalExt = extFromContentType(contentType);
    const sourceExt = isIcnsFile
      ? contentType === 'image/jpeg'
        ? 'jpg'
        : 'png'
      : canonicalExt || (isVideoUpload ? 'mp4' : 'bin');
    const ext = sourceExt;
    let finalFilename: string;
    let targetDir: string;

    if (customFilename) {
      finalFilename = `${customFilename}.${ext}`;
      targetDir = resolveUploadTargetDir(folderParam, true);
    } else if (folderParam === 'comparisons') {
      const rawSlug = searchParams.get('slug');
      const cleanSlug = rawSlug ? sanitizeFilename(rawSlug) : null;
      const cleanName = cleanSlug ? `${cleanSlug}-before` : file.name.split('.')[0];
      finalFilename = `${cleanName}.${ext}`;
      targetDir = 'assets/projects/comparisons';
    } else if (folderParam === 'about-gallery') {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateStamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
      const uniq = crypto.randomUUID().slice(0, 6);
      const baseName = file.name
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      finalFilename = `galeri-foto-${dateStamp}-${uniq}${baseName ? `-${baseName}` : ''}.${ext}`;
      targetDir = resolveUploadTargetDir(folderParam, false);
    } else {
      // Strip the source extension first so we can append the canonical
      // one consistently (matters for images that get transcoded to a
      // different format than the user uploaded).
      const baseName = file.name
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-');
      finalFilename = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${baseName}.${ext}`;
      targetDir = resolveUploadTargetDir(folderParam, false);
    }

    targetDir = scopeUploadDirectory(siteId, targetDir);
    const storagePath = `${targetDir}/${finalFilename}`;
    let videoStats: {
      originalSize: number;
      optimizedSize: number;
      previewSize: number;
      posterSize: number;
    } | null = null;

    if (isVideoUpload) {
      contentType = file.type || 'application/octet-stream';
      videoStats = {
        originalSize: originalBuffer.length,
        optimizedSize: buffer.length,
        previewSize: 0,
        posterSize: 0,
      };
    }

    const cacheControl = 'public, max-age=31536000, immutable';
    const uploadMain = () =>
      uploadToR2({
        key: storagePath,
        body: buffer,
        contentType,
        cacheControl,
      });

    // AUDIT HIGH: kuota storage per-site kini ditegakkan di jalur upload
    // utama (sebelumnya hanya di jalur presign/direct & project media).
    // Hanya path tenant `sites/{id}/...` yang masuk cakupan kuota;
    // `default-site` memakai layout legacy `assets/...` di luar prefix
    // tersebut — konsisten dengan guard `/api/admin/upload/direct`.
    // Cek + upload dibungkus SATU lock per-site agar tidak ada race
    // TOCTOU (meniru pola project-cover/project-media).
    const siteQuotaMatch = storagePath.match(/^sites\/([a-zA-Z0-9_-]+)\//);
    let r2Main: Awaited<ReturnType<typeof uploadToR2>>;
    if (siteQuotaMatch) {
      const site = await getAdminSiteContext(siteQuotaMatch[1]);
      const incomingBytes = buffer.length;
      r2Main = await withSiteQuotaLock(site.siteId, async () => {
        await enforceSiteStorageQuotaUnlocked(site.siteId, incomingBytes, site.quota);
        return uploadMain();
      });
    } else {
      r2Main = await uploadMain();
    }

    return NextResponse.json({
      url: r2Main.url,
      storagePath,
      finalFilename,
      contentType,
      videoStats,
      imageStats,
      audioStats,
      storageProvider: 'r2',
      success: true,
    });
  } catch (e) {
    if (e instanceof SiteContextError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }

    // Kuota storage terlampaui — samakan respons dengan route project media
    // (403 + errorCode) supaya admin UI bisa menampilkan sisa/limit kuota.
    if (e instanceof ProjectQuotaError) {
      return NextResponse.json(
        { error: e.message, errorCode: e.errorCode, details: e.details },
        { status: e.errorCode === 'SITE_NOT_FOUND' ? 404 : 403 }
      );
    }

    console.error('Upload Error:', e);

    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Upload failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!(await validateSiteMutationRequest(req, SITE_ID, { checkCsrf: true }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const storagePath = searchParams.get('path');

    if (!storagePath) {
      return NextResponse.json({ error: 'Missing storage path' }, { status: 400 });
    }

    const hasTraversalOrBackup =
      storagePath.includes('..') ||
      storagePath.includes('\\') ||
      storagePath.includes('/backups/');
    const isAllowedSitePath = storagePath.startsWith(`sites/${SITE_ID}/`);
    const isAllowedLegacyPath =
      SITE_ID === 'default-site' &&
      (storagePath.startsWith('assets/') || storagePath.startsWith('temp/'));

    if (hasTraversalOrBackup || (!isAllowedSitePath && !isAllowedLegacyPath)) {
      return NextResponse.json({ error: 'Forbidden path' }, { status: 403 });
    }

    if (!isR2StorageConfigured()) {
      // Deferred R2 (v1.3.78): 503 ramah tanpa membocorkan nama kunci env.
      return mediaDisabled();
    }

    await deleteFromR2(storagePath);

    return NextResponse.json({ success: true });
  } catch (e) {
    if (e instanceof SiteContextError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('Delete Error:', e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
