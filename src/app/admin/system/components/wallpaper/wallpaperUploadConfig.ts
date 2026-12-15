// Konstanta + helper murni untuk panel Desktop Wallpaper.
// Dipindah apa adanya dari `WallpaperManager.tsx` (tanpa perubahan logika).

import type { WallpaperUploadProfile } from '@/contexts/BackgroundUploadContext';
import { detectImageDimensions } from '@/lib/media';
import { readVideoDimensions, checkMinResolution } from '@/lib/videoMeta';

// Width target untuk preview card di admin grid (2 kolom @ aspect-video di
// container ~1200px). Pakai 800px sebagai upper bound supaya 2x DPI tetap
// tajam tanpa harus download asset 2K.
export const PREVIEW_WIDTH = 800;
export const PREVIEW_HEIGHT = 450;

// Hard ceiling untuk file wallpaper. Match dengan
// `MAX_CLIENT_COMPRESS_SIZE` di BackgroundUploadContext supaya validation
// admin-side dan compress-side konsisten. Live wallpaper 4K dari source
// internet tipikal 30-50 MB, jadi 60 MB cukup longgar untuk pass-through
// Ultra; di sisi lain mencegah upload 100+ MB raw export yang merusak
// Lighthouse LCP visitor mobile.
export const MAX_WALLPAPER_FILE_SIZE = 60 * 1024 * 1024;

// Persisted toggle: admin pilih sekali, apply untuk semua upload sampai
// mereka ubah lagi. Simpan di sessionStorage (bukan localStorage) supaya:
//   1. Pilihan bertahan di tab yang sama (admin tidak harus re-pick
//      tiap kali pindah halaman).
//   2. Tab baru / browser restart = preference fresh — penting di
//      shared computer (kantor) supaya admin lain tidak warisan
//      pilihan dari sesi sebelumnya.
//
// Default: 'high' (1440p) — sweet spot untuk monitor 1080p / 24" QHD.
export const PROFILE_STORAGE_KEY = 'admin.wallpaper-upload-profile';
export const VALID_PROFILES: readonly WallpaperUploadProfile[] = ['high', 'ultra'] as const;

export function readStoredProfile(): WallpaperUploadProfile {
  if (typeof window === 'undefined') return 'high';
  try {
    const raw = window.sessionStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw && (VALID_PROFILES as readonly string[]).includes(raw)) {
      return raw as WallpaperUploadProfile;
    }
  } catch {
    // Quota / disabled storage → fallback default.
  }
  return 'high';
}

/**
 * Untuk URL Unsplash kita inject query param `w` dan `q` agar CDN-nya melayani
 * versi yang lebih kecil. Ini menghemat MB per card vs. download full-res
 * (mis. `?w=2070`) yang sebelumnya selalu ditarik penuh ke kartu kecil ini.
 */
export function buildOptimizedUrl(url: string): string {
  if (!url) return url;
  const isUnsplash = url.includes('images.unsplash.com') || url.includes('plus.unsplash.com');
  if (!isUnsplash) return url;

  try {
    const u = new URL(url);
    u.searchParams.set('w', String(PREVIEW_WIDTH));
    u.searchParams.set('q', '70');
    u.searchParams.set('auto', 'format');
    u.searchParams.set('fit', 'crop');
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * Validate semua file (video & image) sebelum di-enqueue.
 *
 * Video:
 *   - Size ≤ 60 MB (ceiling pipeline)
 *   - Min 1920×1080 (FullHD baseline)
 *
 * Image:
 *   - Size ≤ 30 MB (ceiling /api/upload route)
 *   - Min 1920×1080 (sama dengan video supaya tidak pecah saat
 *     fullscreen di display HD/4K)
 *   - Server akan auto resize ke max 3840px + transcode ke WebP q82
 *     supaya bandwidth visitor tetap hemat.
 *
 * Untuk video:
 *   - Enforce resolusi minimum 1920x1080 supaya saat tampil
 *     fullscreen sebagai wallpaper desktop, browser tidak harus
 *     upsample (yang bikin frame pecah).
 *   - Enforce ceiling 60 MB. Live wallpaper > 60 MB bikin LCP
 *     visitor mobile terjun bebas dan re-encode WASM browser bisa
 *     OOM tab. Admin diminta export ulang ke target sesuai profile
 *     dulu (1440p untuk High, 2160p untuk Ultra).
 *
 * Image: tidak divalidasi di sisi server di sini karena pipeline upload
 * sudah re-encode dan resize via sharp.
 */
export async function validateWallpaperFiles(
  files: File[],
  uploadProfile: WallpaperUploadProfile
): Promise<string | null> {
  const targetLabel = uploadProfile === 'ultra' ? '2160p (~30-50 MB)' : '1440p (~10-20 MB)';
  for (const file of files) {
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');

    if (!isVideo && !isImage) {
      return (
        `File "${file.name}" tipe-nya ${file.type || 'unknown'}. ` +
        `Wallpaper hanya mendukung video (mp4/webm) atau image ` +
        `(jpg/png/webp/avif/heic/heif).`
      );
    }

    if (isVideo) {
      // 1) Size ceiling video — fail fast sebelum metadata read.
      if (file.size > MAX_WALLPAPER_FILE_SIZE) {
        return (
          `Video "${file.name}" berukuran ${(file.size / 1024 / 1024).toFixed(1)} MB, ` +
          `melewati batas ${MAX_WALLPAPER_FILE_SIZE / 1024 / 1024} MB. ` +
          `Export ulang ke ${targetLabel} dulu, lalu upload lagi.`
        );
      }

      // 2) Resolusi minimum video.
      try {
        const dim = await readVideoDimensions(file);
        const check = checkMinResolution(dim, 1920, 1080);
        if (!check.ok) {
          return (
            `Video "${file.name}" beresolusi ${check.width}x${check.height}. ` +
            `Wallpaper video minimal 1920x1080 supaya tampilan tidak pecah ` +
            `saat di-fullscreen. Silakan upload versi resolusi lebih tinggi.`
          );
        }
      } catch (err) {
        console.error('validateWallpaperFiles: gagal baca metadata video', err);
        return (
          `Tidak bisa membaca metadata video "${file.name}". ` +
          `Pastikan file tidak rusak dan formatnya MP4/WebM.`
        );
      }
    }

    if (isImage) {
      // 1) Size ceiling image — match server `/api/upload` MAX_IMAGE_BYTES.
      const MAX_IMAGE_SIZE = 30 * 1024 * 1024;
      if (file.size > MAX_IMAGE_SIZE) {
        return (
          `Image "${file.name}" berukuran ${(file.size / 1024 / 1024).toFixed(1)} MB, ` +
          `melewati batas ${MAX_IMAGE_SIZE / 1024 / 1024} MB. ` +
          `Compress dulu (JPEG quality 85% biasanya cukup) lalu upload lagi.`
        );
      }

      // 2) Resolusi minimum image — SKIP untuk HEIC/HEIF.
      //
      // Browser non-Safari (Chrome/Firefox di Windows/Linux) tidak
      // decode HEIC native, jadi `<img>` validation akan gagal
      // walau file-nya valid. Server-side sharp bisa decode HEIC/
      // HEIF; defer validation ke server, dan kalau resolusinya
      // di bawah minimum, server akan tolak via response 413/400
      // (saat sharp pipeline menghasilkan dimensi sub-1080).
      //
      // Untuk format yang browser support langsung (JPEG/PNG/WebP/
      // AVIF di browser modern), validate di client supaya feedback
      // instant.
      const isHeic = file.type === 'image/heic' || file.type === 'image/heif';
      if (!isHeic) {
        const objectUrl = URL.createObjectURL(file);
        try {
          const dim = await detectImageDimensions(objectUrl);
          const check = checkMinResolution(dim, 1920, 1080);
          if (!check.ok) {
            return (
              `Image "${file.name}" beresolusi ${check.width}x${check.height}. ` +
              `Wallpaper image minimal 1920x1080 supaya tampilan tidak pecah ` +
              `saat di-fullscreen. Silakan upload versi resolusi lebih tinggi.`
            );
          }
        } catch (err) {
          console.error('validateWallpaperFiles: gagal baca metadata image', err);
          return (
            `Tidak bisa membaca metadata image "${file.name}". ` +
            `Pastikan file tidak rusak dan formatnya JPG/PNG/WebP/AVIF/HEIC/HEIF.`
          );
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      }
    }
  }
  return null;
}
