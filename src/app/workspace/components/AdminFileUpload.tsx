'use client';

import { useState, useRef, useCallback, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '@/contexts/ToastContext';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import {
  type CompressionContext,
  type CompressionPresetId,
  MAX_FORMDATA_IMAGE_BYTES,
  MAX_FORMDATA_VIDEO_BYTES,
  getCompressionPresetLabel,
  isCompressibleImage,
} from '@/lib/media/compressionPresets';
import { compressImageFile } from '@/lib/media/clientImageCompress';
import { useFileValidation, useFFmpeg, useStorageUpload } from './file-upload/hooks';
import { UploadProgress, UploadDropzone } from './file-upload/components';
import type { AdminFileUploadProps, UploadedAsset } from './file-upload/types';

// Import wrappers for lazy loading
import ImageCropper from '@/components/admin/ImageCropper';
import VideoTrimmer from '@/components/admin/VideoTrimmer';

export default function AdminFileUpload({
  onUpload,
  onUploadResult,
  accept = 'image/*,video/*',
  multiple = true,
  maxFiles = 10,
  maxSize = 10,
  className = '',
  disabled = false,
  enableCrop = false,
  enableVideoTrim = false,
  autoUpload = true,
  onFileSelect,
  folder,
  customFilename,
  onUploadStart,
  onUploadEnd,
  onUploadProgress,
  customValidator,
  variant = 'default',
  buttonLabel,
}: AdminFileUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [progress, setProgress] = useState(0);

  // Cegah tutup tab tak sengaja saat upload sedang berjalan di Galeri / Logo / Showcase.
  useEffect(() => {
    if (!status) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [status]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoCompressChainRef = useRef<Promise<unknown>>(Promise.resolve());
  const { showSuccess: showSuccessToast, showError, showWarning } = useToast();
  const { csrfToken: _csrfToken } = useAdminAuth();
  const { chooseCompressionPreset } = useCompressionPreset();
  const compressionContext: CompressionContext =
    folder === 'wallpapers' ? 'wallpaper' : 'default';

  // Cropping & Trimming State
  const [activeCrop, setActiveCrop] = useState<{ src: string; file: File } | null>(null);
  const [activeTrim, setActiveTrim] = useState<{ file: File } | null>(null);

  // Hooks
  const { validateFiles } = useFileValidation({ accept, maxSize });
  const { compressVideo } = useFFmpeg(setStatus);
  const { upload, uploadVideoDirectToR2 } = useStorageUpload({
    folder,
    customFilename,
    csrfToken: _csrfToken || '',
  });

  const executeUpload = useCallback(
    async (
      files: File[],
      compressionPreset: CompressionPresetId,
      trimOptions?: {
        start: number;
        end: number;
        crop?: { x: number; y: number; width: number; height: number } | null;
      }
    ) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        showError('Koneksi internet sedang offline. Hubungkan jaringan lalu coba unggah lagi.');
        return;
      }

      const fileProgress = new Array(files.length).fill(0);
      const reportProgress = (value: number) => {
        const next = Math.min(100, Math.max(0, Math.round(value)));
        setProgress(next);
        onUploadProgress?.(next);
      };
      const reportFileProgress = (index: number, value: number) => {
        fileProgress[index] = Math.min(100, Math.max(0, Math.round(value)));
        const total = fileProgress.reduce((sum, item) => sum + item, 0);
        reportProgress(total / files.length);
      };

      setStatus('starting');
      reportProgress(0);
      onUploadStart?.();

      const summary = {
        compressedImages: 0,
        imageSavedBytes: 0,
        compressedVideos: 0,
        videoSavedBytes: 0,
        videoPreviews: 0,
        serverImageSaved: 0,
        serverImageSavedBytes: 0,
        serverAudioSaved: 0,
        serverAudioSavedBytes: 0,
      };

      try {
        const uploadPromises = files.map(async (file, index) => {
          let fileToUpload = file;
          let videoWasClientProcessed = false;

          const isVideo = file.type.startsWith('video/');
          const isImage = isCompressibleImage(file);
          const isWallpaperVideo = isVideo && folder === 'wallpapers';

          // ---------- IMAGE COMPRESSION (Client Canvas -> WebP) ----------
          if (isImage && compressionPreset !== 'original') {
            setStatus(`Mengompres gambar (${getCompressionPresetLabel(compressionPreset)})...`);
            reportFileProgress(index, 12);
            const compressedImg = await compressImageFile(
              file,
              compressionPreset,
              compressionContext
            );
            fileToUpload = compressedImg.file;
            if (compressedImg.compressed) {
              summary.compressedImages += 1;
              summary.imageSavedBytes += Math.max(
                0,
                compressedImg.originalSize - compressedImg.finalSize
              );
            }
            reportFileProgress(index, 25);
          }

          // ---------- VIDEO COMPRESSION / TRIM (Browser FFmpeg WASM) ----------
          if (isVideo) {
            const hasTrim = !!trimOptions;
            const shouldClientCompress = hasTrim || compressionPreset !== 'original';

            if (shouldClientCompress) {
              const activePreset = compressionPreset === 'original' ? 'high' : compressionPreset;
              const runVideoEncode = async (): Promise<File> => {
                const originalSize = file.size;
                const encoded = await compressVideo(
                  file,
                  (p) => reportFileProgress(index, Math.min(70, p * 0.7)),
                  {
                    trimOptions,
                    compressionPreset: activePreset,
                    context: compressionContext,
                  }
                );
                reportFileProgress(index, 72);
                summary.compressedVideos += 1;
                summary.videoSavedBytes += Math.max(0, originalSize - encoded.size);
                return encoded;
              };

              // Serialkan FFmpeg WASM agar batch multi-video tidak saling bentrok.
              const prevChain = videoCompressChainRef.current;
              const nextTask = prevChain.catch(() => undefined).then(runVideoEncode);
              videoCompressChainRef.current = nextTask.catch(() => undefined);

              try {
                fileToUpload = await nextTask;
                videoWasClientProcessed = true;
              } catch (e) {
                if (hasTrim) {
                  // Jangan pernah membocorkan video mentah yang belum di-trim / masih beraudio.
                  throw new Error(
                    'Gagal memotong/mengompres video di browser. Unggahan dibatalkan agar video mentah tidak terunggah.'
                  );
                }
                console.error('Client compression failed, falling back to original', e);
                showWarning('Mesin kompresi sedang tidak tersedia. Mengunggah file asli...');
              }
            }
          }

          // Cek batas FormData server (30 MB gambar, 60 MB video) termasuk untuk mode deferred
          // (mis. Cover Proyek yang baru diunggah saat klik Simpan Proyek).
          if (
            fileToUpload.type.startsWith('image/') &&
            fileToUpload.size > MAX_FORMDATA_IMAGE_BYTES
          ) {
            throw new Error(
              `Ukuran gambar (${formatBytes(fileToUpload.size)}) masih melewati batas unggah 30 MB. Pilih preset kompresi lebih ringan.`
            );
          }

          if (
            isVideo &&
            !isWallpaperVideo &&
            fileToUpload.size > MAX_FORMDATA_VIDEO_BYTES
          ) {
            throw new Error(
              `Ukuran video (${formatBytes(fileToUpload.size)}) masih melewati batas unggah 60 MB. Pilih preset lebih ringan atau potong durasi video.`
            );
          }

          // ---------- WALLPAPER VIDEO: direct-to-R2 path ----------
          if (isWallpaperVideo && !trimOptions) {
            setStatus('Capturing poster frame...');
            const baseProgress = videoWasClientProcessed ? 72 : 2;
            reportFileProgress(index, baseProgress);
            let posterBlob: Blob | null = null;
            try {
              const { captureVideoPoster } = await import('@/lib/videoPoster');
              const captured = await captureVideoPoster(fileToUpload);
              posterBlob = captured.blob;
            } catch (e) {
              console.warn('Poster capture failed (will skip):', e);
            }

            setStatus('Uploading Video...');
            const netStart = videoWasClientProcessed ? 75 : 5;
            const netSpan = videoWasClientProcessed ? 22 : 90;
            reportFileProgress(index, netStart);
            const result = await uploadVideoDirectToR2(fileToUpload, {
              posterBlob,
              onUploadProgress: (networkProgress) => {
                reportFileProgress(index, netStart + (networkProgress / 100) * netSpan);
              },
            });
            if (!result.success) {
              throw new Error(result.error || 'Direct R2 upload failed');
            }
            setStatus('Finalizing...');
            reportFileProgress(index, 100);
            return {
              url: result.url,
              previewUrl: result.previewUrl,
              posterUrl: result.posterUrl,
            } as UploadedAsset;
          }

          // DEFERRED UPLOAD MODE
          if (autoUpload === false && onFileSelect) {
            onFileSelect(fileToUpload);
            const blobUrl = URL.createObjectURL(fileToUpload);
            reportFileProgress(index, 100);
            return { url: blobUrl } as UploadedAsset;
          }

          // IMMEDIATE UPLOAD MODE
          const isUploadingVideo = fileToUpload.type.startsWith('video/');
          const uploadStart = videoWasClientProcessed
            ? 72
            : isImage && compressionPreset !== 'original'
              ? 25
              : 0;
          const uploadSpan = 92 - uploadStart;

          setStatus(isUploadingVideo ? 'Uploading Video...' : 'Uploading to Storage...');
          reportFileProgress(index, uploadStart);
          const { url, success, error, videoStats, imageStats, audioStats, previewUrl, posterUrl } =
            await upload(fileToUpload, {
              skipMainVideoOptimization: videoWasClientProcessed,
              onUploadProgress: (networkProgress) => {
                reportFileProgress(index, uploadStart + (networkProgress / 100) * uploadSpan);
                if (networkProgress >= 100) {
                  setStatus(
                    isUploadingVideo ? 'Menyelesaikan Unggahan Video...' : 'Menyelesaikan Unggahan...'
                  );
                }
              },
            });
          if (!success) {
            throw new Error(error || 'Upload failed');
          }
          setStatus('Finalizing...');
          reportFileProgress(index, 95);

          if (videoStats && videoStats.previewSize > 0) {
            summary.videoPreviews += 1;
          }

          if (imageStats && imageStats.optimizedSize < imageStats.originalSize) {
            summary.serverImageSaved += 1;
            summary.serverImageSavedBytes += imageStats.originalSize - imageStats.optimizedSize;
          }

          if (audioStats && audioStats.optimizedSize < audioStats.originalSize) {
            summary.serverAudioSaved += 1;
            summary.serverAudioSavedBytes += audioStats.originalSize - audioStats.optimizedSize;
          }

          reportFileProgress(index, 100);

          return { url, previewUrl, posterUrl } as UploadedAsset;
        });

        const results = await Promise.all(uploadPromises);
        const urlResults = results.map((r) => r.url);
        onUpload(urlResults);
        if (onUploadResult) {
          onUploadResult(results);
        }

        if (autoUpload !== false) {
          const details: string[] = [];
          if (summary.compressedImages > 0) {
            details.push(
              `${summary.compressedImages} gambar dikompres (hemat ${formatBytes(summary.imageSavedBytes)})`
            );
          }
          if (summary.compressedVideos > 0) {
            details.push(
              `${summary.compressedVideos} video dikompres (hemat ${formatBytes(summary.videoSavedBytes)})`
            );
          }
          if (summary.videoPreviews > 0) {
            details.push(`${summary.videoPreviews} video siap dengan preview`);
          }
          if (summary.serverImageSaved > 0) {
            details.push(
              `${summary.serverImageSaved} gambar dioptimalkan (hemat ${formatBytes(summary.serverImageSavedBytes)})`
            );
          }
          if (summary.serverAudioSaved > 0) {
            details.push(
              `${summary.serverAudioSaved} audio dikompres (hemat ${formatBytes(summary.serverAudioSavedBytes)})`
            );
          }
          const fileLabel = files.length === 1 ? 'Berkas' : `${files.length} berkas`;
          showSuccessToast(
            details.length > 0
              ? `${fileLabel} selesai diproses: ${details.join(' · ')}.`
              : `${fileLabel} selesai diproses.`
          );
        }

        setStatus('Upload Complete!');
        reportProgress(100);

        await new Promise((resolve) => setTimeout(resolve, 2000));
      } catch (err: unknown) {
        console.error(err);
        showError(`Process failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      } finally {
        setStatus('');
        setProgress(0);
        onUploadEnd?.();
      }
    },
    [
      compressVideo,
      compressionContext,
      upload,
      uploadVideoDirectToR2,
      onUpload,
      onUploadResult,
      onUploadStart,
      onUploadEnd,
      onUploadProgress,
      showSuccessToast,
      showError,
      showWarning,
      autoUpload,
      onFileSelect,
      folder,
    ]
  );

  const promptAndUpload = useCallback(
    async (
      files: File[],
      trimOptions?: {
        start: number;
        end: number;
        crop?: { x: number; y: number; width: number; height: number } | null;
      }
    ) => {
      const hasTrim = Boolean(trimOptions);
      const preset = await chooseCompressionPreset({
        files,
        context: compressionContext,
        disableOriginal: hasTrim,
        disableOriginalReason: hasTrim
          ? 'Video yang dipotong (trim/crop) wajib diproses ulang sehingga opsi Asli dinonaktifkan.'
          : undefined,
      });
      if (!preset) return;
      await executeUpload(files, preset, trimOptions);
    },
    [chooseCompressionPreset, compressionContext, executeUpload]
  );

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      if (disabled) return;
      const fileArray = Array.from(files);

      if (fileArray.some((f) => f.size <= 0)) {
        showError('Berkas kosong (0 byte) tidak dapat diunggah.');
        return;
      }

      if (fileArray.length > maxFiles) {
        showError(`Too many files. Maximum ${maxFiles} files allowed`);
        return;
      }

      const validationErrors = validateFiles(fileArray);
      if (validationErrors.length > 0) {
        showError(`Invalid files: ${validationErrors.join(', ')}`);
        return;
      }

      if (customValidator) {
        try {
          const customError = await customValidator(fileArray);
          if (customError) {
            showError(customError);
            return;
          }
        } catch (err) {
          console.error('customValidator threw', err);
          showError(err instanceof Error ? err.message : 'Validasi file gagal');
          return;
        }
      }

      // Handle crop for single raster image (jangan rasterize GIF animasi atau SVG vektor)
      if (
        enableCrop &&
        fileArray.length === 1 &&
        fileArray[0].type.startsWith('image/') &&
        fileArray[0].type !== 'image/gif' &&
        fileArray[0].type !== 'image/svg+xml'
      ) {
        const file = fileArray[0];
        const reader = new FileReader();
        reader.onload = () => {
          setActiveCrop({ src: reader.result as string, file });
        };
        reader.readAsDataURL(file);
        return;
      }

      // Handle trim for single video
      if (enableVideoTrim && fileArray.length === 1 && fileArray[0].type.startsWith('video/')) {
        setActiveTrim({ file: fileArray[0] });
        return;
      }

      await promptAndUpload(fileArray);
    },
    [
      disabled,
      maxFiles,
      validateFiles,
      promptAndUpload,
      enableCrop,
      enableVideoTrim,
      showError,
      customValidator,
    ]
  );

  // Crop handlers
  const handleCropComplete = async (croppedBlob: Blob) => {
    if (!activeCrop) return;
    const outputType = croppedBlob.type || activeCrop.file.type || 'image/png';
    const baseName = activeCrop.file.name.replace(/\.[^.]+$/, '') || 'cropped';
    const ext = outputType === 'image/jpeg' ? 'jpg' : 'png';
    const croppedFile = new File([croppedBlob], `${baseName}.${ext}`, {
      type: outputType,
      lastModified: Date.now(),
    });
    setActiveCrop(null);
    await promptAndUpload([croppedFile]);
  };

  const handleCropCancel = () => setActiveCrop(null);

  // Trim handlers
  const handleTrimConfirm = (
    start: number,
    end: number,
    crop?: { x: number; y: number; width: number; height: number } | null
  ) => {
    if (!activeTrim) return;
    const file = activeTrim.file;
    setActiveTrim(null);
    void promptAndUpload([file], { start, end, crop });
  };

  const handleTrimCancel = () => setActiveTrim(null);

  // Drag & drop handlers
  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled) setIsDragOver(true);
    },
    [disabled]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (!disabled && e.dataTransfer.files.length > 0) {
        void handleFiles(Array.from(e.dataTransfer.files));
      }
    },
    [disabled, handleFiles]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const snapshot = Array.from(e.target.files);
        e.target.value = '';
        void handleFiles(snapshot);
      }
    },
    [handleFiles]
  );

  const handleClick = useCallback(() => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [disabled]);

  return (
    <>
      {/* Modals */}
      {activeCrop && (
        <UploadModalPortal>
          <ImageCropperWrapper
            src={activeCrop.src}
            onConfirm={handleCropComplete}
            onCancel={handleCropCancel}
          />
        </UploadModalPortal>
      )}

      {activeTrim && (
        <UploadModalPortal>
          <VideoTrimmerWrapper
            file={activeTrim.file}
            onConfirm={handleTrimConfirm}
            onCancel={handleTrimCancel}
          />
        </UploadModalPortal>
      )}

      {/* Upload Area */}
      <div
        className={
          variant === 'button' ? `w-auto flex-shrink-0 ${className}` : `w-full ${className}`
        }
      >
        {status ? (
          <UploadProgress status={status} progress={progress} />
        ) : variant === 'compact' ? (
          <div className="w-full">
            <input
              ref={fileInputRef}
              type="file"
              accept={accept}
              multiple={multiple}
              onChange={handleFileInput}
              className="hidden"
              disabled={disabled}
            />
            <button
              type="button"
              disabled={disabled}
              className={`relative flex w-full items-center justify-center gap-2 rounded-lg border-[1.5px] border-dashed px-3 py-2.5 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                isDragOver
                  ? 'border-[#1E45FB] bg-[#1E45FB]/[0.06] text-[#1E45FB]'
                  : 'border-[#0D0D10] bg-[#F8F8F6] text-[#0D0D10] hover:bg-white'
              } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={handleClick}
              aria-label="Unggah Berkas"
            >
              <span className="flex items-center gap-2">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
                  {isDragOver ? 'Lepas berkas' : 'Unggah Berkas'}
                </span>
              </span>
            </button>
          </div>
        ) : variant === 'button' ? (
          <div className="inline-flex">
            <input
              ref={fileInputRef}
              type="file"
              accept={accept}
              multiple={multiple}
              onChange={handleFileInput}
              className="hidden"
              disabled={disabled}
            />
            <button
              type="button"
              disabled={disabled}
              className={`inline-flex h-8 min-h-0 min-w-0 flex-shrink-0 items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              }`}
              onClick={handleClick}
              aria-label={buttonLabel || 'Unggah Berkas'}
            >
              <svg
                className="h-4 w-4 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              {buttonLabel && <span>{buttonLabel}</span>}
            </button>
          </div>
        ) : (
          <UploadDropzone
            isDragOver={isDragOver}
            disabled={disabled}
            accept={accept}
            multiple={multiple}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={handleClick}
            onFileInput={handleFileInput}
            fileInputRef={fileInputRef}
          />
        )}
      </div>
    </>
  );
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function UploadModalPortal({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return null;

  return createPortal(<div className="fixed inset-0 z-[100000]">{children}</div>, document.body);
}

// Wrappers for Lazy Loading
function ImageCropperWrapper({
  src,
  onConfirm,
  onCancel,
}: {
  src: string;
  onConfirm: (b: Blob) => void;
  onCancel: () => void;
}) {
  return <ImageCropper imageSrc={src} onCropComplete={onConfirm} onCancel={onCancel} />;
}

function VideoTrimmerWrapper({
  file,
  onConfirm,
  onCancel,
}: {
  file: File;
  onConfirm: (
    s: number,
    e: number,
    c?: { x: number; y: number; width: number; height: number } | null
  ) => void;
  onCancel: () => void;
}) {
  return <VideoTrimmer file={file} onConfirm={onConfirm} onCancel={onCancel} />;
}

// Re-export hooks and components
export * from './file-upload/hooks';
export * from './file-upload/components';
