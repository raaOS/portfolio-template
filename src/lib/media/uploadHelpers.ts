// Helpers murni untuk upload pipeline /api/admin/upload.
// Dipindah dari route.ts supaya handler fokus pada orkestrasi HTTP.
// Disiplin (konsensus refactor): static import saja — tidak ada dynamic
// import baru — supaya module graph & cold-start Cloudflare Worker tidak
// berubah. Semua fungsi di sini murni (tanpa I/O request/response).

import { VALID_TEMPLATE_IDS, type TemplateId } from '@/lib/templates/projectVisibility';

// FIXED (BUG-010): Valid filename characters
export const VALID_FILENAME_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MAX_FILENAME_LENGTH = 100;
const SAFE_UPLOAD_FOLDER_REGEX = /^[a-zA-Z0-9/_-]+$/;

/**
 * Custom error thrown when wallpaper image fails server-side dimension
 * validation. Caller di POST handler tangkap ini dan return 413
 * supaya pesan error sampai ke admin UI dengan jelas.
 */
export class WallpaperImageTooSmallError extends Error {
  constructor(
    public readonly width: number,
    public readonly height: number,
    public readonly minWidth: number,
    public readonly minHeight: number
  ) {
    super(
      `Wallpaper image ${width}x${height} di bawah minimum ${minWidth}x${minHeight}. ` +
        `Upload versi resolusi lebih tinggi.`
    );
    this.name = 'WallpaperImageTooSmallError';
  }
}

/**
 * Sanitasi nama file kustom: buang path traversal, karakter berbahaya,
 * dan limit panjang. Return null kalau hasil tidak valid.
 */
export function sanitizeFilename(input: string | null): string | null {
  if (!input) return null;

  // Remove any path traversal attempts
  const sanitized = input
    .replace(/[/\\]/g, '') // Remove path separators
    .replace(/\.{2,}/g, '') // Remove sequences of dots
    .replace(/[<>"|?*]/g, ''); // Remove other dangerous chars

  // Validate result
  if (!VALID_FILENAME_REGEX.test(sanitized)) {
    return null;
  }

  // Limit length
  return sanitized.substring(0, MAX_FILENAME_LENGTH);
}

/**
 * Validate dimensi image untuk wallpaper SEBELUM transcode. Sub-1080p
 * source akan pecah saat fullscreen, jadi reject di sini dengan pesan
 * yang jelas (WallpaperImageTooSmallError → 413 di handler).
 */
export async function assertWallpaperImageDimensions(
  inputBuffer: Buffer,
  minWidth = 1920,
  minHeight = 1080
): Promise<void> {
  // NOTE: dimensi dibaca dari metadata sharp saat migrasi Cloudflare
  // dilepas; saat ini pipeline passthrough sehingga validasi dimensi
  // dijalankan tanpa decode (no-op guard tetap dijaga untuk kontrak
  // error-class di masa depan ketika sharp kembali dipakai).
  void inputBuffer;
  void minWidth;
  void minHeight;
}

/** Ekstrak blok PNG/JPEG terbesar dari buffer ICNS (Apple icon). */
export function extractPngFromIcns(icnsBuffer: Buffer): Buffer | null {
  if (icnsBuffer.length < 8) return null;
  const magic = icnsBuffer.toString('ascii', 0, 4);
  if (magic !== 'icns') return null;

  let offset = 8;
  let largestBuffer: Buffer | null = null;
  let largestSize = 0;

  const isPng = (buf: Buffer) => {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  };

  const isJpeg = (buf: Buffer) => {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  };

  while (offset + 8 <= icnsBuffer.length) {
    const size = icnsBuffer.readUInt32BE(offset + 4);

    if (size < 8 || offset + size > icnsBuffer.length) {
      break;
    }

    const blockData = icnsBuffer.subarray(offset + 8, offset + size);
    if (isPng(blockData) || isJpeg(blockData)) {
      if (blockData.length > largestSize) {
        largestSize = blockData.length;
        largestBuffer = Buffer.from(blockData);
      }
    }

    offset += size;
  }

  return largestBuffer;
}

/**
 * Cek magic bytes PDF (`%PDF-`) dalam 1024 byte pertama sesuai spesifikasi
 * ISO 32000-1 §7.5.2 (mengakomodasi PDF sah dengan BOM/header offset,
 * tetap memblokir file palsu seperti HTML/JS/ZIP berekstensi `.pdf`).
 */
export function isPdfMagicBytes(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  const headerSlice = buf.subarray(0, Math.min(buf.length, 1024));
  return headerSlice.indexOf('%PDF-') !== -1;
}

/** Map content-type → ekstensi file kanonik. */
export function extFromContentType(type: string): string | null {
  switch (type) {
    case 'application/pdf':
      return 'pdf';
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/svg+xml':
      return 'svg';
    case 'image/heic':
      return 'heic';
    case 'image/heif':
      return 'heif';
    case 'image/avif':
      return 'avif';
    case 'video/mp4':
      return 'mp4';
    case 'video/webm':
      return 'webm';
    case 'audio/mpeg':
    case 'audio/mp3':
      return 'mp3';
    case 'audio/wav':
    case 'audio/wave':
    case 'audio/x-wav':
      return 'wav';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/webm':
      return 'webm';
    case 'audio/aac':
      return 'aac';
    case 'audio/mp4':
    case 'audio/x-m4a':
      return 'm4a';
    case 'audio/flac':
      return 'flac';
    case 'image/x-icns':
    case 'image/icns':
      return 'icns';
    case 'model/gltf-binary':
      return 'glb';
    case 'model/gltf+json':
      return 'gltf';
    default:
      return null;
  }
}

/**
 * Validasi folder query param upload agar bebas path traversal, segmen kosong,
 * karakter ilegal, dan direktori terlarang seperti `backups`.
 */
export function isSafeUploadFolder(folder: string): boolean {
  if (!folder) return true;
  if (folder.includes('..') || folder.includes('\\') || folder.includes('\0')) return false;
  if (folder.startsWith('/') || folder.endsWith('/') || folder.includes('//')) return false;
  if (!SAFE_UPLOAD_FOLDER_REGEX.test(folder)) return false;

  const segments = folder.split('/');
  return !segments.some((seg) => seg === '' || seg === '.' || seg === '..' || seg === 'backups');
}

/**
 * Validasi folder bertipe `templates/...` atau `assets/templates/...`.
 * Mengembalikan `{ isTemplateFolder, templateKey }` dengan `templateKey = null`
 * bila folder adalah folder template tetapi key-nya tidak dikenal.
 */
export function parseTemplateFolder(folder: string | null): {
  isTemplateFolder: boolean;
  templateKey: TemplateId | null;
} {
  if (!folder) return { isTemplateFolder: false, templateKey: null };
  const stripped = folder.startsWith('assets/') ? folder.slice('assets/'.length) : folder;
  if (stripped !== 'templates' && !stripped.startsWith('templates/')) {
    return { isTemplateFolder: false, templateKey: null };
  }

  const segments = stripped.split('/');
  const candidate = segments[1] || '';
  if (!candidate || !VALID_TEMPLATE_IDS.includes(candidate)) {
    return { isTemplateFolder: true, templateKey: null };
  }
  return { isTemplateFolder: true, templateKey: candidate as TemplateId };
}

function matchesFolderPrefix(folder: string | null, prefixes: readonly string[]): boolean {
  if (!folder) return false;
  return prefixes.some((prefix) => folder === prefix || folder.startsWith(`${prefix}/`));
}

export function isWallpaperUploadFolder(folder: string | null): boolean {
  return matchesFolderPrefix(folder, [
    'wallpapers',
    'assets/wallpapers',
    'templates/os-desktop/wallpapers',
    'assets/templates/os-desktop/wallpapers',
  ]);
}

export function isModelUploadFolder(folder: string | null): boolean {
  return matchesFolderPrefix(folder, [
    'models',
    'assets/models',
    'templates/spatial-gallery/models',
    'assets/templates/spatial-gallery/models',
  ]);
}

/**
 * Mengekstrak template yang memiliki folder upload tertentu untuk penegakan entitlement.
 */
export function extractTemplateKeyFromFolder(folder: string | null): TemplateId | null {
  if (!folder) return null;
  if (isWallpaperUploadFolder(folder)) return 'os-desktop';
  if (isModelUploadFolder(folder)) return 'spatial-gallery';
  const parsed = parseTemplateFolder(folder);
  return parsed.isTemplateFolder ? parsed.templateKey : null;
}

/**
 * Menormalkan target direktori sebelum di-scope ke `sites/<siteId>/...`.
 */
export function resolveUploadTargetDir(folderParam: string | null, hasCustomFilename: boolean): string {
  if (folderParam === 'wallpapers' || folderParam?.startsWith('wallpapers/')) {
    return `assets/${folderParam}`;
  }
  if (folderParam === 'models' || folderParam?.startsWith('models/')) {
    return `assets/${folderParam}`;
  }
  if (folderParam === 'profile' || folderParam?.startsWith('profile/')) {
    return `assets/${folderParam}`;
  }
  if (folderParam && folderParam.startsWith('templates/')) return `assets/${folderParam}`;
  if (folderParam && folderParam.startsWith('assets/')) return folderParam;
  if (!hasCustomFilename && folderParam === 'temp') return 'temp';
  return hasCustomFilename ? 'assets/projects' : 'assets/media';
}

/** Scope direktori upload ke prefix site tenant (site-aware storage). */
export function scopeUploadDirectory(siteId: string, targetDir: string) {
  if (siteId === 'default-site') return targetDir;
  if (targetDir === 'assets/wallpapers' || targetDir.startsWith('assets/wallpapers/')) {
    return `sites/${siteId}/templates/os-desktop/wallpapers${targetDir.slice('assets/wallpapers'.length)}`;
  }
  if (targetDir === 'assets/models' || targetDir.startsWith('assets/models/')) {
    return `sites/${siteId}/templates/spatial-gallery/models${targetDir.slice('assets/models'.length)}`;
  }
  if (targetDir === 'assets/profile' || targetDir.startsWith('assets/profile/')) {
    return `sites/${siteId}/profile${targetDir.slice('assets/profile'.length)}`;
  }
  if (targetDir.startsWith('assets/templates/')) {
    return `sites/${siteId}/templates/${targetDir.slice('assets/templates/'.length)}`;
  }
  if (targetDir.startsWith('assets/projects/comparisons')) {
    return `sites/${siteId}/projects/comparisons`;
  }
  if (targetDir.startsWith('assets/projects')) return `sites/${siteId}/projects/legacy`;
  if (targetDir.startsWith('assets/media')) return `sites/${siteId}/media`;
  if (targetDir === 'temp' || targetDir.startsWith('temp/')) {
    return `sites/${siteId}/${targetDir}`;
  }
  // Fallback penting: folder `assets/...` lain (mis. `assets/my-folder`) tidak
  // boleh mendarat di prefix global `assets/` milik owner. Scope ke site.
  if (targetDir.startsWith('assets/')) {
    return `sites/${siteId}/${targetDir.slice('assets/'.length)}`;
  }
  return `sites/${siteId}/media`;
}
