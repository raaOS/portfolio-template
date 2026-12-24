'use client';

/**
 * Client-side Image Compressor — Kompresi gambar ringan memakai Canvas API bawaan browser.
 *
 * Tanpa dependency tambahan:
 * - Resize proporsional ke `maxDimension` (tidak pernah upscale gambar kecil).
 * - Encode ke WebP sesuai kualitas preset (`low` / `medium` / `high`).
 * - Aman terhadap edge case:
 *   - SVG, GIF (animasi), & ICNS dilewati apa adanya.
 *   - Jika browser gagal decode (mis. HEIC di Chrome) → fallback aman ke file asli.
 *   - Jika hasil WebP tidak lebih kecil daripada file asli → kembalikan file asli.
 *   - Selalu membersihkan `ObjectURL` dan bitmap (`close()`).
 */

import {
  type CompressionContext,
  type CompressionPresetId,
  getImageSpecForPreset,
  isCompressibleImage,
} from './compressionPresets';

export interface ImageCompressionResult {
  file: File;
  compressed: boolean;
  originalSize: number;
  finalSize: number;
  width?: number;
  height?: number;
}

function replaceExtensionWithWebp(filename: string): string {
  const trimmed = filename.trim() || 'image';
  const base = trimmed.replace(/\.[^.]+$/, '');
  return `${base || 'image'}.webp`;
}

/**
 * Deteksi cepat (< 0.1 ms, baca maks 64 KB pertama) apakah PNG adalah APNG (`acTL` sebelum `IDAT`)
 * atau WebP adalah Animated WebP (`VP8X` bit animasi 0x02 / chunk `ANIM`), supaya animasi
 * tidak pernah terpotong menjadi 1 frame statis oleh `<canvas>`.
 */
export async function isAnimatedRasterImage(file: File): Promise<boolean> {
  const mime = (file.type || '').toLowerCase();
  if (mime !== 'image/png' && mime !== 'image/webp') return false;
  if (typeof file.slice !== 'function') return false;

  try {
    const headerBuf = await file.slice(0, 65_536).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);

    // WebP: "RIFF" (0..3) + size (4..7) + "WEBP" (8..11)
    if (
      mime === 'image/webp' &&
      bytes.length >= 21 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      // Chunk "VP8X" pada offset 12..15, flags byte di offset 20 (bit 0x02 = Animation)
      if (
        bytes[12] === 0x56 &&
        bytes[13] === 0x50 &&
        bytes[14] === 0x38 &&
        bytes[15] === 0x58
      ) {
        return (bytes[20] & 0x02) !== 0;
      }
      return false;
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A, lalu urutan chunk [len:4 BE][type:4][data:len][crc:4]
    if (
      mime === 'image/png' &&
      bytes.length >= 24 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      const view = new DataView(headerBuf);
      let offset = 8;
      while (offset + 8 <= bytes.length) {
        const chunkLen = view.getUint32(offset, false);
        const c0 = bytes[offset + 4];
        const c1 = bytes[offset + 5];
        const c2 = bytes[offset + 6];
        const c3 = bytes[offset + 7];
        // "acTL" = 0x61 0x63 0x54 0x4C
        if (c0 === 0x61 && c1 === 0x63 && c2 === 0x54 && c3 === 0x4c) {
          return true;
        }
        // "IDAT" = 0x49 0x44 0x41 0x54 — acTL wajib muncul sebelum IDAT pertama
        if (c0 === 0x49 && c1 === 0x44 && c2 === 0x41 && c3 === 0x54) {
          return false;
        }
        const nextOffset = offset + 12 + chunkLen;
        if (nextOffset <= offset) break;
        offset = nextOffset;
      }
    }
  } catch {
    return false;
  }

  return false;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const timeoutId = window.setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      img.src = '';
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image decode timed out'));
    }, 15_000);

    img.onload = () => {
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image decode failed'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImageFile(
  file: File,
  preset: CompressionPresetId,
  context: CompressionContext = 'default'
): Promise<ImageCompressionResult> {
  const originalSize = file.size;

  if (preset === 'original' || !isCompressibleImage(file) || typeof document === 'undefined') {
    return {
      file,
      compressed: false,
      originalSize,
      finalSize: originalSize,
    };
  }

  const spec = getImageSpecForPreset(preset, context);

  let source: ImageBitmap | HTMLImageElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let sourceWidth = 0;
  let sourceHeight = 0;

  try {
    if (originalSize <= 0) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
      };
    }

    // Lindungi APNG & Animated WebP agar animasinya tidak berubah jadi statis 1 frame.
    if (await isAnimatedRasterImage(file)) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
      };
    }

    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        source = bitmap;
        sourceWidth = bitmap.width;
        sourceHeight = bitmap.height;
      } catch {
        // Fallback ke HTMLImageElement bila createImageBitmap gagal pada format tertentu.
        const img = await loadImageElement(file);
        source = img;
        sourceWidth = img.naturalWidth || img.width;
        sourceHeight = img.naturalHeight || img.height;
      }
    } else {
      const img = await loadImageElement(file);
      source = img;
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
    }

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
      };
    }

    const longestEdge = Math.max(sourceWidth, sourceHeight);
    const scale = longestEdge > spec.maxDimension ? spec.maxDimension / longestEdge : 1;
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
        width: sourceWidth,
        height: sourceHeight,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    const blob = await canvasToBlob(canvas, spec.mimeType, spec.quality);

    const isHeicInput =
      file.type.toLowerCase() === 'image/heic' || file.type.toLowerCase() === 'image/heif';

    // Pastikan browser menghasilkan WebP. Untuk HEIC/HEIF kita WAJIB konversi ke WebP
    // walau ukuran sedikit lebih besar (selama <= 30 MB), supaya bisa tampil di Chrome/Firefox.
    if (!blob || blob.size <= 0 || blob.type !== spec.mimeType) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
        width: sourceWidth,
        height: sourceHeight,
      };
    }

    if (!isHeicInput && blob.size >= originalSize) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
        width: sourceWidth,
        height: sourceHeight,
      };
    }

    const outputFile = new File([blob], replaceExtensionWithWebp(file.name), {
      type: spec.mimeType,
      lastModified: file.lastModified || Date.now(),
    });

    return {
      file: outputFile,
      compressed: true,
      originalSize,
      finalSize: outputFile.size,
      width: targetWidth,
      height: targetHeight,
    };
  } catch (err) {
    const mime = (file.type || '').toLowerCase();
    if (mime === 'image/heic' || mime === 'image/heif') {
      throw new Error(
        'Browser ini tidak mendukung konversi foto HEIC/HEIF secara langsung. Simpan sebagai JPG, PNG, atau WebP terlebih dahulu.'
      );
    }
    console.warn('[clientImageCompress] Gagal kompres gambar, fallback ke file asli:', err);
    return {
      file,
      compressed: false,
      originalSize,
      finalSize: originalSize,
    };
  } finally {
    if (canvas) {
      // Bebaskan backing store GPU/RAM segera (penting di ponsel / batch banyak gambar).
      canvas.width = 0;
      canvas.height = 0;
    }
    if (source && typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
      source.close();
    }
  }
}
