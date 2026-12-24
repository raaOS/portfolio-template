/**
 * Compression Presets — Definisi tunggal untuk preset kompresi gambar & video.
 *
 * Dipakai oleh:
 * - Popup pilihan kompresi (`CompressionPresetDialog.tsx`)
 * - Kompresor gambar sisi browser (`clientImageCompress.ts`)
 * - Kompresor video FFmpeg WASM (`useFFmpeg.ts`)
 * - Antrean upload Wallpaper, Explorer, Proyek, Profil, Majalah, & Hero Video
 *
 * Trade-off preset (aman untuk browser single-thread WASM):
 * - `low`    : resolusi lebih ringkas + FFmpeg `veryfast` (paling cepat, hemat kuota)
 * - `medium` : resolusi seimbang + FFmpeg `fast` (rekomendasi harian)
 * - `high`   : resolusi tinggi + FFmpeg `medium` (lebih lambat, kompresi paling efisien)
 * - `original`: unggah apa adanya tanpa kompresi ulang
 */

export type CompressionPresetId = 'low' | 'medium' | 'high' | 'original';
export type ActiveCompressionPresetId = Exclude<CompressionPresetId, 'original'>;
export type CompressionContext = 'default' | 'wallpaper';
export type VideoEncodingSpeed = 'veryfast' | 'fast' | 'medium';

export interface VideoCompressionSpec {
  targetHeight: number;
  crf: string;
  /** Bitrate cap (anti-VBR-spike di browser playback). */
  maxrate: string;
  /** Buffer size — konvensi 2× maxrate untuk x264. */
  bufsize: string;
  /** FFmpeg x264 `-preset` (aman di WASM: veryfast / fast / medium). */
  ffmpegPreset: VideoEncodingSpeed;
}

export interface ImageCompressionSpec {
  /** Sisi terpanjang maksimum dalam piksel (tidak pernah upscale). */
  maxDimension: number;
  /** Kualitas encode WebP 0..1. */
  quality: number;
  mimeType: 'image/webp';
}

export interface CompressionPresetOption {
  id: CompressionPresetId;
  label: string;
  badge?: string;
  speedLabel: string;
  description: string;
  imageSummary: string;
  videoSummary: string;
}

export const DEFAULT_COMPRESSION_PRESET: CompressionPresetId = 'medium';

const VALID_PRESET_IDS: readonly CompressionPresetId[] = ['low', 'medium', 'high', 'original'];

/**
 * Format gambar raster yang aman dikompres via Canvas → WebP di browser.
 * SVG (vektor), GIF (bisa animasi), dan ICNS sengaja tidak masuk agar tidak rusak.
 */
const COMPRESSIBLE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
]);

export const VIDEO_SPECS_BY_CONTEXT: Record<
  CompressionContext,
  Record<ActiveCompressionPresetId, VideoCompressionSpec>
> = {
  default: {
    low: {
      targetHeight: 720,
      crf: '26',
      maxrate: '2500k',
      bufsize: '5M',
      ffmpegPreset: 'veryfast',
    },
    medium: {
      targetHeight: 1080,
      crf: '23',
      maxrate: '5M',
      bufsize: '10M',
      ffmpegPreset: 'fast',
    },
    high: {
      targetHeight: 1440,
      crf: '20',
      maxrate: '8M',
      bufsize: '16M',
      ffmpegPreset: 'medium',
    },
  },
  wallpaper: {
    low: {
      targetHeight: 1080,
      crf: '23',
      maxrate: '5M',
      bufsize: '10M',
      ffmpegPreset: 'veryfast',
    },
    medium: {
      targetHeight: 1440,
      crf: '18',
      maxrate: '8M',
      bufsize: '16M',
      ffmpegPreset: 'fast',
    },
    high: {
      targetHeight: 2160,
      crf: '20',
      maxrate: '18M',
      bufsize: '36M',
      ffmpegPreset: 'medium',
    },
  },
};

export const IMAGE_SPECS_BY_CONTEXT: Record<
  CompressionContext,
  Record<ActiveCompressionPresetId, ImageCompressionSpec>
> = {
  default: {
    low: { maxDimension: 1280, quality: 0.75, mimeType: 'image/webp' },
    medium: { maxDimension: 1920, quality: 0.84, mimeType: 'image/webp' },
    high: { maxDimension: 2560, quality: 0.92, mimeType: 'image/webp' },
  },
  wallpaper: {
    low: { maxDimension: 1920, quality: 0.78, mimeType: 'image/webp' },
    medium: { maxDimension: 2560, quality: 0.85, mimeType: 'image/webp' },
    high: { maxDimension: 3840, quality: 0.92, mimeType: 'image/webp' },
  },
};

export function getVideoSpecForPreset(
  preset: ActiveCompressionPresetId,
  context: CompressionContext = 'default'
): VideoCompressionSpec {
  return VIDEO_SPECS_BY_CONTEXT[context][preset];
}

export function getImageSpecForPreset(
  preset: ActiveCompressionPresetId,
  context: CompressionContext = 'default'
): ImageCompressionSpec {
  return IMAGE_SPECS_BY_CONTEXT[context][preset];
}

export function isCompressibleImage(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/gif' || mime === 'image/svg+xml' || mime === 'image/icns' || mime === 'image/x-icns') {
    return false;
  }
  const dotIdx = file.name.lastIndexOf('.');
  if (dotIdx > 0) {
    const ext = file.name.slice(dotIdx + 1).toLowerCase();
    if (ext === 'icns' || ext === 'svg' || ext === 'gif') {
      return false;
    }
  }
  return COMPRESSIBLE_IMAGE_MIMES.has(mime);
}

export function isCompressibleVideo(file: File): boolean {
  return (file.type || '').toLowerCase().startsWith('video/');
}

const SERVER_ACCEPTED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);
const BROWSER_SAFE_ORIGINAL_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
export const MAX_FORMDATA_VIDEO_BYTES = 60 * 1024 * 1024;
export const MAX_FORMDATA_IMAGE_BYTES = 30 * 1024 * 1024;

export function analyzeCompressibleFiles(files: readonly File[]): {
  imageCount: number;
  videoCount: number;
  otherCount: number;
  totalBytes: number;
  hasCompressible: boolean;
  hasUnsupportedOriginalVideo: boolean;
  hasUnsupportedOriginalImage: boolean;
  hasOversizedFormDataVideo: boolean;
  hasOversizedFormDataImage: boolean;
} {
  let imageCount = 0;
  let videoCount = 0;
  let otherCount = 0;
  let totalBytes = 0;
  let hasUnsupportedOriginalVideo = false;
  let hasUnsupportedOriginalImage = false;
  let hasOversizedFormDataVideo = false;
  let hasOversizedFormDataImage = false;

  for (const file of files) {
    totalBytes += file.size;
    if (isCompressibleImage(file)) {
      imageCount += 1;
      const mime = (file.type || '').toLowerCase();
      if (!BROWSER_SAFE_ORIGINAL_IMAGE_MIMES.has(mime)) {
        hasUnsupportedOriginalImage = true;
      }
      if (file.size > MAX_FORMDATA_IMAGE_BYTES) {
        hasOversizedFormDataImage = true;
      }
    } else if (isCompressibleVideo(file)) {
      videoCount += 1;
      const mime = (file.type || '').toLowerCase();
      if (!SERVER_ACCEPTED_VIDEO_MIMES.has(mime)) {
        hasUnsupportedOriginalVideo = true;
      }
      if (file.size > MAX_FORMDATA_VIDEO_BYTES) {
        hasOversizedFormDataVideo = true;
      }
    } else {
      otherCount += 1;
    }
  }

  return {
    imageCount,
    videoCount,
    otherCount,
    totalBytes,
    hasCompressible: imageCount > 0 || videoCount > 0,
    hasUnsupportedOriginalVideo,
    hasUnsupportedOriginalImage,
    hasOversizedFormDataVideo,
    hasOversizedFormDataImage,
  };
}

export function getCompressionPresetOptions(
  context: CompressionContext = 'default'
): CompressionPresetOption[] {
  const img = IMAGE_SPECS_BY_CONTEXT[context];
  const vid = VIDEO_SPECS_BY_CONTEXT[context];

  return [
    {
      id: 'low',
      label: 'Ringan & Cepat',
      speedLabel: 'veryfast · Paling cepat',
      description: 'Proses paling singkat dan ukuran file paling hemat untuk buka cepat di HP.',
      imageSummary: `Maks ${img.low.maxDimension}px · WebP ${Math.round(img.low.quality * 100)}%`,
      videoSummary: `${vid.low.targetHeight}p · CRF ${vid.low.crf} · ${vid.low.ffmpegPreset}`,
    },
    {
      id: 'medium',
      label: 'Seimbang',
      badge: 'Rekomendasi',
      speedLabel: 'fast · Cepat–sedang',
      description:
        context === 'wallpaper'
          ? 'Tajam untuk layar Full HD sampai QHD 24" dengan ukuran file tetap nyaman.'
          : 'Titik tengah terbaik antara ketajaman tampilan, ukuran file, dan waktu proses.',
      imageSummary: `Maks ${img.medium.maxDimension}px · WebP ${Math.round(img.medium.quality * 100)}%`,
      videoSummary: `${vid.medium.targetHeight}p · CRF ${vid.medium.crf} · ${vid.medium.ffmpegPreset}`,
    },
    {
      id: 'high',
      label: 'Tajam & Padat',
      speedLabel: 'medium · Lebih lambat',
      description:
        context === 'wallpaper'
          ? 'Resolusi hingga 4K dengan efisiensi kompresi lebih teliti. Encode video memakan waktu lebih lama.'
          : 'Detail tinggi dengan kompresi lebih efisien. Video diproses lebih lama di browser.',
      imageSummary: `Maks ${img.high.maxDimension}px · WebP ${Math.round(img.high.quality * 100)}%`,
      videoSummary: `${vid.high.targetHeight}p · CRF ${vid.high.crf} · ${vid.high.ffmpegPreset}`,
    },
    {
      id: 'original',
      label: 'Asli (Tanpa Kompres)',
      speedLabel: 'Instan · Tanpa proses',
      description: 'Unggah file asli apa adanya tanpa mengubah resolusi, format, atau kualitas.',
      imageSummary: 'File asli langsung diunggah',
      videoSummary: 'File asli langsung diunggah',
    },
  ];
}

export function getCompressionPresetLabel(preset: CompressionPresetId): string {
  switch (preset) {
    case 'low':
      return 'Ringan & Cepat';
    case 'medium':
      return 'Seimbang';
    case 'high':
      return 'Tajam & Padat';
    case 'original':
      return 'Asli';
  }
}

export function formatCompressionBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function storageKeyForContext(context: CompressionContext): string {
  return `workspace.upload-compression-preset.${context}`;
}

export function readStoredCompressionPreset(
  context: CompressionContext = 'default'
): CompressionPresetId {
  if (typeof window === 'undefined') return DEFAULT_COMPRESSION_PRESET;
  try {
    const raw = window.sessionStorage.getItem(storageKeyForContext(context));
    if (raw && (VALID_PRESET_IDS as readonly string[]).includes(raw)) {
      return raw as CompressionPresetId;
    }
  } catch {
    // Private mode atau storage penuh — pakai default.
  }
  return DEFAULT_COMPRESSION_PRESET;
}

export function writeStoredCompressionPreset(
  preset: CompressionPresetId,
  context: CompressionContext = 'default'
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(storageKeyForContext(context), preset);
  } catch {
    // Abaikan bila storage tidak tersedia.
  }
}
