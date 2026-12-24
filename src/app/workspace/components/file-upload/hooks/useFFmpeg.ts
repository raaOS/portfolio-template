'use client';

import { useRef, useCallback, useEffect } from 'react';
import type { FFmpeg } from '@ffmpeg/ffmpeg';
import {
  type ActiveCompressionPresetId,
  type CompressionContext,
  type VideoCompressionSpec,
  type VideoEncodingSpeed,
  getVideoSpecForPreset,
} from '@/lib/media/compressionPresets';

interface TrimOptions {
  start: number;
  end: number;
  crop?: { x: number; y: number; width: number; height: number } | null;
}

/**
 * Compression profile knobs.
 *
 * Setting di sini di-tune untuk *live wallpaper* portfolio (motion
 * graphics / CGI / particle), bukan live-action. Konsekuensinya:
 *   - Tidak pakai `-tune film` (yang optimize untuk grain pattern
 *     film analog) — itu justru bikin encoder buang detail di gradient
 *     halus motion graphics.
 *   - Tidak pakai `fps=30` filter — kalau source 60 fps biarkan 60 fps
 *     supaya motion smooth seperti source.
 *   - Cap output `-r 60` di pipeline — source > 60 fps di-decimate
 *     supaya bitrate budget yang sudah di-cap via `-maxrate` tidak
 *     habis untuk frame yang tidak akan terlihat di display 60 Hz.
 *   - CRF agak agresif (18/20) supaya visual nyaris lossless.
 *   - Bitrate cap eksplisit (`-maxrate`/`-bufsize`) supaya browser
 *     tidak terhantam VBR spike yang bisa drop frame saat playback.
 *
 * `quality`:
 *   - 'standard' : 720p,  CRF 24 (default for project media; small files).
 *   - 'high'     : 1440p, CRF 18 (default wallpaper profile — sweet spot
 *                  untuk panel 1080p sampai 24" QHD; 4K monitor masih
 *                  tajam karena CRF 18.)
 *   - 'ultra'    : 2160p, CRF 20 (4K wallpaper — pakai kalau target
 *                  monitor 4K dan source memang 4K. File 2-3× lebih
 *                  besar dari `high`, encode jauh lebih lama di WASM.)
 *
 * Profil ini match 1:1 dengan server `optimizeVideoForPortfolio.PROFILES`
 * (lihat `src/lib/videoOptimization.ts`) supaya output konsisten lewat
 * jalur upload manapun.
 *
 * Honest caveats yang TIDAK ditutup di repo ini:
 *   - Klaim relatif tentang quality (mis. preset `fast` vs `medium`)
 *     diambil dari rule-of-thumb x264 community / dokumentasi ffmpeg
 *     generik. Belum ada A/B test pada source video portfolio asli
 *     untuk konfirmasi numbernya.
 *   - Cap `-r 60` heuristik. Belum di-validasi apakah hasilnya
 *     terlihat lebih baik atau lebih buruk untuk source 120/240 fps
 *     dibanding preserve native fps.
 *   - Encode time hanya estimasi kasar (single thread WASM, system
 *     dependent). Bukan benchmark.
 *
 * The numeric scaler is constructed from `targetHeight` so portrait clips
 * keep their aspect ratio (match short edge to target).
 */
export type VideoCompressionProfile = 'standard' | 'high' | 'ultra';

interface CompressVideoOptions {
  trimOptions?: TrimOptions;
  /** Profil legacy (`standard` | `high` | `ultra`). */
  profile?: VideoCompressionProfile;
  /** Preset kompresi baru (`low` | `medium` | `high`). */
  compressionPreset?: ActiveCompressionPresetId;
  /** Konteks preset (`default` | `wallpaper`). */
  context?: CompressionContext;
  /** Override eksplisit untuk `-preset` x264 (`veryfast` | `fast` | `medium`). */
  speedPreset?: VideoEncodingSpeed;
  /**
   * Jika `true` (default saat tidak trim) dan hasil encode justru lebih besar dari file
   * MP4/WebM asli, kembalikan file asli agar tidak memboroskan kuota R2.
   */
  keepOriginalIfLarger?: boolean;
}

const PROFILE_PRESETS: Record<VideoCompressionProfile, VideoCompressionSpec> = {
  // Standard tetap pakai film tune-equivalent default (no tune flag) di
  // bawah supaya project thumbnail tidak terdampak quality bump.
  standard: { targetHeight: 720, crf: '24', maxrate: '3M', bufsize: '6M', ffmpegPreset: 'fast' },
  high: { targetHeight: 1440, crf: '18', maxrate: '8M', bufsize: '16M', ffmpegPreset: 'fast' },
  ultra: { targetHeight: 2160, crf: '20', maxrate: '18M', bufsize: '36M', ffmpegPreset: 'medium' },
};

function resolveVideoSpec(options: CompressVideoOptions): VideoCompressionSpec {
  const base = options.compressionPreset
    ? getVideoSpecForPreset(options.compressionPreset, options.context ?? 'default')
    : PROFILE_PRESETS[options.profile ?? 'standard'];

  if (options.speedPreset) {
    return { ...base, ffmpegPreset: options.speedPreset };
  }
  return base;
}

export function useFFmpeg(onStatusUpdate: (status: string) => void) {
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const loadingPromiseRef = useRef<Promise<FFmpeg> | null>(null);
  const blobUrlsRef = useRef<string[]>([]);

  // Bersihkan Web Worker WASM dan BlobURL 32 MB saat komponen unmount.
  useEffect(() => {
    return () => {
      if (ffmpegRef.current) {
        try {
          ffmpegRef.current.terminate();
        } catch {
          // Abaikan bila worker sudah berhenti.
        }
        ffmpegRef.current = null;
      }
      for (const url of blobUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      blobUrlsRef.current = [];
      loadingPromiseRef.current = null;
    };
  }, []);

  const loadFFmpeg = useCallback(async (): Promise<FFmpeg> => {
    if (ffmpegRef.current) return ffmpegRef.current;
    if (loadingPromiseRef.current) return loadingPromiseRef.current;

    const loadTask = (async () => {
      onStatusUpdate('Loading Compression Core...');

      const { FFmpeg } = await import('@ffmpeg/ffmpeg');
      const { toBlobURL } = await import('@ffmpeg/util');

      const ffmpeg = new FFmpeg();
      let coreURL = '';
      let wasmURL = '';
      try {
        const configuredBaseURL = process.env.NEXT_PUBLIC_FFMPEG_BASE_URL?.replace(/\/+$/, '');
        const baseURL = configuredBaseURL || window.location.origin + '/ffmpeg';
        coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
        wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');
        blobUrlsRef.current.push(coreURL, wasmURL);
        await ffmpeg.load({ coreURL, wasmURL });
      } catch {
        if (coreURL) URL.revokeObjectURL(coreURL);
        if (wasmURL) URL.revokeObjectURL(wasmURL);
        blobUrlsRef.current = blobUrlsRef.current.filter((u) => u !== coreURL && u !== wasmURL);
        throw new Error('Compression engine failed to load.');
      }
      ffmpegRef.current = ffmpeg;
      return ffmpeg;
    })();

    loadingPromiseRef.current = loadTask;
    try {
      return await loadTask;
    } finally {
      // Reset agar kegagalan load tidak pernah ter-cache permanen.
      if (loadingPromiseRef.current === loadTask) {
        loadingPromiseRef.current = null;
      }
    }
  }, [onStatusUpdate]);

  const compressVideo = useCallback(
    async (
      file: File,
      onProgress: (p: number) => void,
      options?: CompressVideoOptions | TrimOptions
    ): Promise<File> => {
      // Backward compatibility: callers used to pass `trimOptions` as the
      // 3rd argument directly. If the object looks like a trim payload we
      // wrap it in the new options shape transparently.
      const normalized: CompressVideoOptions = (() => {
        if (!options) return {};
        if ('start' in options && 'end' in options) {
          return { trimOptions: options as TrimOptions };
        }
        return options as CompressVideoOptions;
      })();
      const trimOptions = normalized.trimOptions;
      const profile = resolveVideoSpec(normalized);

      onStatusUpdate('Initializing Compressor...');
      const ffmpeg = await loadFFmpeg();
      onStatusUpdate('Compressing Video (Wait)...');

      const inputName = 'input.mp4';
      const outputName = 'output.mp4';
      const startTime = Date.now();

      const handleProgress = ({ progress }: { progress: number }) => {
        const clamped = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
        const percent = Math.round(clamped * 100);
        onProgress(percent);
        if (clamped > 0) {
          const elapsed = (Date.now() - startTime) / 1000;
          const estimatedTotal = elapsed / clamped;
          const remaining = Math.max(0, Math.round(estimatedTotal - elapsed));
          onStatusUpdate(`Compressing Video (${percent}%) - ~${remaining}s remaining...`);
        } else {
          onStatusUpdate(`Compressing Video (${percent}%)...`);
        }
      };

      const ffmpegArgs: string[] = [];

      if (trimOptions) {
        ffmpegArgs.push('-ss', trimOptions.start.toString());
        ffmpegArgs.push('-to', trimOptions.end.toString());
      }

      ffmpegArgs.push('-i', inputName);

      const filters: string[] = [];

      if (trimOptions?.crop) {
        const { width, height, x, y } = trimOptions.crop;
        const w = Math.round(width / 2) * 2;
        const h = Math.round(height / 2) * 2;
        const px = Math.round(x / 2) * 2;
        const py = Math.round(y / 2) * 2;
        filters.push(`crop=${w}:${h}:${px}:${py}`);
      }

      // Match the short edge to the target; never upscale (`min(...,ih)`).
      const target = profile.targetHeight;
      filters.push(
        `scale='if(gt(iw,ih),-2,min(${target},iw))':'if(gt(iw,ih),min(${target},ih),-2)'`
      );
      ffmpegArgs.push('-vf', filters.join(','));

      ffmpegArgs.push('-c:v', 'libx264');
      ffmpegArgs.push('-crf', profile.crf);
      // Variasi preset aman untuk WASM single-thread: veryfast / fast / medium.
      ffmpegArgs.push('-preset', profile.ffmpegPreset);
      ffmpegArgs.push('-maxrate', profile.maxrate);
      ffmpegArgs.push('-bufsize', profile.bufsize);
      ffmpegArgs.push('-g', '60');
      ffmpegArgs.push('-keyint_min', '60');
      ffmpegArgs.push('-r', '60');
      ffmpegArgs.push('-pix_fmt', 'yuv420p');
      ffmpegArgs.push('-an');
      ffmpegArgs.push('-movflags', '+faststart');
      ffmpegArgs.push(outputName);

      ffmpeg.on('progress', handleProgress);
      try {
        const { fetchFile } = await import('@ffmpeg/util');
        await ffmpeg.writeFile(inputName, await fetchFile(file));

        const exitCode = await ffmpeg.exec(ffmpegArgs);
        if (typeof exitCode === 'number' && exitCode !== 0) {
          throw new Error(`FFmpeg gagal memproses video (kode ${exitCode}).`);
        }

        const data = await ffmpeg.readFile(outputName);
        const blob = new Blob([data as BlobPart], { type: 'video/mp4' });
        const rawBase = file.name.replace(/\.[^.]+$/, '').trim();
        const outputFileName = `${rawBase || 'video'}.mp4`;
        const outputFile = new File([blob], outputFileName, { type: 'video/mp4' });

        // Jangan biarkan re-encode memperbesar file MP4/WebM yang sudah ringkas
        // (kecuali sedang trim/crop atau pemanggil meminta paksa re-encode).
        const keepOriginalIfLarger = normalized.keepOriginalIfLarger ?? !trimOptions;
        const isAlreadyWebPlayable = file.type === 'video/mp4' || file.type === 'video/webm';
        if (keepOriginalIfLarger && isAlreadyWebPlayable && outputFile.size >= file.size) {
          return file;
        }

        return outputFile;
      } finally {
        ffmpeg.off('progress', handleProgress);
        await ffmpeg.deleteFile(inputName).catch(() => undefined);
        await ffmpeg.deleteFile(outputName).catch(() => undefined);
      }
    },
    [loadFFmpeg, onStatusUpdate]
  );

  return { compressVideo };
}
