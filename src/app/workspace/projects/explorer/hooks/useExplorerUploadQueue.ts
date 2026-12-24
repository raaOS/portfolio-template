// ═══════════════════════════════════════════════════════════════════
// useExplorerUploadQueue — antrean upload & kompresi FFmpeg untuk
// Folder Project (diekstrak dari AdminExplorerClient.tsx, Phase 2).
//
// Kepemilikan (sesuai konsensus refactor):
// - compressChainRef: serialisasi WASM FFmpeg single-thread — dua
//   kompresi paralel akan me-reset WASM heap. Wajib tetap satu
//   promise chain di hook ini, jangan dipecah.
// - currentParentIdRef: mirror state folder aktif supaya closure
//   async (XHR progress, register) selalu baca folder terbaru.
// - fileInputRef: input hidden dikelola hook, komponen hanya render.
// - Rollback: upload sukses tapi register gagal → aset R2 dihapus
//   via DELETE /api/admin/upload (cleanupUploadedAssets).
// ═══════════════════════════════════════════════════════════════════
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useFFmpeg } from '@/app/workspace/components/file-upload/hooks';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import { useWorkspaceNavigationGuard } from '@/components/admin/WorkspaceNavigationGuard';
import {
  MAX_FORMDATA_VIDEO_BYTES,
  formatCompressionBytes,
  getCompressionPresetLabel,
  isCompressibleImage,
} from '@/lib/media/compressionPresets';
import { compressImageFile } from '@/lib/media/clientImageCompress';
import { AnyExplorerNode } from '@/types/explorer';

const PENDING_UPLOADS_STORAGE_KEY = 'workspace:explorer-pending-uploads';
const MAX_PDF_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_RAW_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_EXPLORER_NAME_LENGTH = 200;
const UPLOAD_TIMEOUT_MS = 180_000;

function truncateExplorerName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= MAX_EXPLORER_NAME_LENGTH) return trimmed;
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx > 0 && trimmed.length - dotIdx <= 12) {
    const ext = trimmed.slice(dotIdx);
    return `${trimmed.slice(0, MAX_EXPLORER_NAME_LENGTH - ext.length)}${ext}`;
  }
  return trimmed.slice(0, MAX_EXPLORER_NAME_LENGTH);
}

const ALLOWED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'svg',
  'avif',
  'heic',
  'heif',
  'icns',
  'pdf',
  'mp4',
  'webm',
  'mp3',
  'wav',
  'ogg',
  'aac',
  'm4a',
  'flac',
]);

export type UploadResult = {
  url: string;
  previewUrl?: string;
  posterUrl?: string;
  storagePath?: string;
  previewPath?: string;
  posterPath?: string;
  finalFilename?: string;
  contentType?: string;
  videoStats?: { optimizedSize: number };
  imageStats?: { optimizedSize: number };
  audioStats?: { optimizedSize: number };
};

export type ActiveUpload = {
  id: string;
  name: string;
  progress: number;
  status: 'compressing' | 'uploading' | 'registering' | 'success' | 'error';
  error?: string;
};

export function getFileKind(
  mimeType: string,
  fileName?: string
): 'image' | 'video' | 'audio' | 'pdf' | 'text' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType === 'application/pdf' || fileName?.toLowerCase().endsWith('.pdf')) return 'pdf';
  return 'text';
}

function isSupportedExplorerFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (
    file.type.startsWith('image/') ||
    file.type.startsWith('video/') ||
    file.type.startsWith('audio/') ||
    file.type === 'application/pdf'
  ) {
    return true;
  }
  return ALLOWED_EXTENSIONS.has(ext);
}

function readPendingUploadsFromStorage(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PENDING_UPLOADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function writePendingUploadsToStorage(names: string[]) {
  if (typeof window === 'undefined') return;
  try {
    if (names.length === 0) {
      window.localStorage.removeItem(PENDING_UPLOADS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PENDING_UPLOADS_STORAGE_KEY, JSON.stringify(names));
    }
  } catch {
    // Abaikan bila localStorage diblokir mode privat.
  }
}

function parseServerErrorMessage(responseText: string, status: number): string {
  try {
    const parsed = JSON.parse(responseText) as { error?: string; message?: string };
    if (parsed.error) return parsed.error;
    if (parsed.message) return parsed.message;
  } catch {
    // Respons bukan JSON.
  }
  if (status === 413) return 'Ukuran berkas melebihi batas server.';
  if (status === 401 || status === 403) return 'Sesi admin berakhir. Silakan muat ulang halaman.';
  if (status === 503) return 'Penyimpanan media (R2) belum aktif untuk situs ini.';
  return `Gagal mengunggah (kode ${status}).`;
}

interface UseExplorerUploadQueueParams {
  /** Folder explorer yang sedang dibuka (state komponen). */
  currentParentId: string | null;
  /** Refresh daftar node setelah seluruh antrean selesai. */
  fetchNodes: (parentId: string | null) => Promise<void> | void;
  /** Setter optimistic insert file yang baru terdaftar ke folder aktif. */
  setNodes: React.Dispatch<React.SetStateAction<AnyExplorerNode[]>>;
}

export function useExplorerUploadQueue({
  currentParentId,
  fetchNodes,
  setNodes,
}: UseExplorerUploadQueueParams) {
  const [isUploading, setIsUploading] = useState(false);
  const [activeUploads, setActiveUploads] = useState<Record<string, ActiveUpload>>({});
  const [interruptedUploads, setInterruptedUploads] = useState<string[]>(() =>
    readPendingUploadsFromStorage()
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const { csrfToken } = useAdminAuth();
  const { showError, showSuccess, showWarning } = useToast();
  const { chooseCompressionPreset } = useCompressionPreset();
  const ignoreCompressionStatus = useCallback(() => undefined, []);
  const { compressVideo } = useFFmpeg(ignoreCompressionStatus);

  const compressChainRef = React.useRef<Promise<void>>(Promise.resolve());
  const currentParentIdRef = React.useRef<string | null>(null);
  const activeBatchesRef = React.useRef(0);
  const pendingNamesRef = React.useRef<Set<string>>(new Set());
  const activeXhrsRef = React.useRef<Set<XMLHttpRequest>>(new Set());
  const isUnmountedRef = React.useRef(false);

  useEffect(() => {
    currentParentIdRef.current = currentParentId;
  }, [currentParentId]);

  useEffect(() => {
    isUnmountedRef.current = false;
    const xhrs = activeXhrsRef.current;
    return () => {
      isUnmountedRef.current = true;
      for (const xhr of xhrs) {
        xhr.abort();
      }
      xhrs.clear();
    };
  }, []);

  useWorkspaceNavigationGuard(
    'explorer-upload-queue',
    isUploading
      ? () =>
          'Unggahan berkas di Folder Project masih berjalan. Jika berpindah sekarang, unggahan akan dibatalkan.'
      : null
  );

  // Cegah tutup tab tak sengaja (`Ctrl+W` / tombol `X`) selama masih ada unggahan berjalan.
  useEffect(() => {
    if (!isUploading) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isUploading]);

  const dismissInterruptedUploads = useCallback(() => {
    setInterruptedUploads([]);
    writePendingUploadsToStorage([]);
  }, []);

  const cleanupUploadedAssets = useCallback(
    async (uploadResult: UploadResult) => {
      const paths = [uploadResult.storagePath, uploadResult.previewPath, uploadResult.posterPath].filter(
        (path): path is string => Boolean(path)
      );
      await Promise.all(
        paths.map((path) =>
          fetch(`/api/admin/upload?path=${encodeURIComponent(path)}`, {
            method: 'DELETE',
            headers: {
              'x-csrf-token': getWritableCsrfToken(csrfToken),
            },
          }).catch((error) => {
            console.warn('[AdminExplorer] Failed to rollback uploaded asset:', path, error);
          })
        )
      );
    },
    [csrfToken]
  );

  const handleUploadFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const processFiles = useCallback(
    async (filesArray: File[]) => {
      if (filesArray.length === 0) return;

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        showError('Koneksi internet sedang offline. Hubungkan jaringan lalu coba unggah lagi.');
        return;
      }

      const validFiles: File[] = [];
      const skippedReasons: string[] = [];
      for (const file of filesArray) {
        if (file.size <= 0) {
          skippedReasons.push(`"${file.name}" kosong`);
          continue;
        }
        if (!isSupportedExplorerFile(file)) {
          const ext = file.name.split('.').pop()?.toLowerCase() || 'ini';
          skippedReasons.push(`"${file.name}" (.${ext} tidak didukung)`);
          continue;
        }
        const kind = getFileKind(file.type, file.name);
        if (kind === 'pdf' && file.size > MAX_PDF_BYTES) {
          skippedReasons.push(`"${file.name}" (PDF > 30 MB)`);
          continue;
        }
        if (kind === 'image' && file.size > MAX_IMAGE_BYTES) {
          skippedReasons.push(`"${file.name}" (gambar > 30 MB)`);
          continue;
        }
        if (kind === 'audio' && file.size > MAX_AUDIO_BYTES) {
          skippedReasons.push(`"${file.name}" (audio > 25 MB)`);
          continue;
        }
        if (kind === 'video' && file.size > MAX_RAW_VIDEO_BYTES) {
          skippedReasons.push(`"${file.name}" (video mentah > 200 MB)`);
          continue;
        }
        validFiles.push(file);
      }

      if (skippedReasons.length === 1) {
        showError(`${skippedReasons[0]} dilewati.`);
      } else if (skippedReasons.length > 1) {
        showError(
          `${skippedReasons.length} berkas dilewati (${skippedReasons.slice(0, 2).join(', ')}${skippedReasons.length > 2 ? ', …' : ''}).`
        );
      }

      if (validFiles.length === 0) return;

      // Bersihkan banner crash lama begitu user mulai unggah baru.
      setInterruptedUploads([]);

      // Snapshot folder tujuan saat upload dimulai supaya pindah folder di tengah
      // encode/upload tidak mendaftarkan berkas ke folder yang salah.
      const targetParentId = currentParentIdRef.current;

      const compressionPreset = await chooseCompressionPreset({
        files: validFiles,
        context: 'default',
        title: 'Pilih Kompresi Berkas Folder Project',
      });
      if (!compressionPreset) return;

      activeBatchesRef.current += 1;
      setIsUploading(true);

      const uploadPromises = validFiles.map(async (file) => {
        const uploadId = Math.random().toString(36).substring(7);
        const trackingKey = `${uploadId}:${file.name}`;
        pendingNamesRef.current.add(trackingKey);
        writePendingUploadsToStorage(
          Array.from(pendingNamesRef.current).map((item) => item.slice(item.indexOf(':') + 1))
        );

        setActiveUploads((prev) => ({
          ...prev,
          [uploadId]: {
            id: uploadId,
            name: file.name,
            progress: 0,
            status: 'uploading',
          },
        }));

        const updateUpload = (updates: Partial<ActiveUpload>) => {
          setActiveUploads((prev) => ({
            ...prev,
            [uploadId]: { ...prev[uploadId], ...updates },
          }));
        };

        try {
          let fileToUpload = file;
          let videoWasClientProcessed = false;

          if (compressionPreset !== 'original' && isCompressibleImage(file)) {
            updateUpload({ status: 'compressing', progress: 20 });
            const compressedImg = await compressImageFile(file, compressionPreset, 'default');
            fileToUpload = compressedImg.file;
            if (compressedImg.compressed) {
              // Dihitung ke ringkasan batch agar tidak spam toast saat upload massal.
            }
            updateUpload({ status: 'uploading', progress: 0 });
          } else if (compressionPreset !== 'original' && file.type.startsWith('video/')) {
            updateUpload({ status: 'compressing', progress: 0 });
            await new Promise<void>((resolve, reject) => {
              compressChainRef.current = compressChainRef.current
                .then(async () => {
                  if (isUnmountedRef.current) return;
                  try {
                    fileToUpload = await compressVideo(
                      file,
                      (progress) => updateUpload({ progress }),
                      { compressionPreset, context: 'default' }
                    );
                    videoWasClientProcessed = true;
                  } catch (error) {
                    if (isUnmountedRef.current) return;
                    console.warn(
                      '[AdminExplorer] Video compression failed, uploading original:',
                      error
                    );
                    showWarning(
                      `Mesin kompresi tidak tersedia untuk "${file.name}". Mengunggah file asli...`
                    );
                  }
                })
                .then(resolve)
                .catch(reject);
            });
            if (isUnmountedRef.current) return;
            updateUpload({ status: 'uploading', progress: 0 });
          }

          if (fileToUpload.type.startsWith('video/') && fileToUpload.size > MAX_FORMDATA_VIDEO_BYTES) {
            throw new Error(
              `Video "${file.name}" (${formatCompressionBytes(fileToUpload.size)}) melewati batas unggah 60 MB. Pilih preset lebih ringan.`
            );
          }

          // 1. Upload to Storage using XMLHttpRequest (timeout + offline listener + error JSON)
          const formData = new FormData();
          formData.append('file', fileToUpload);

          const uploadPromise = new Promise<UploadResult>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.timeout = UPLOAD_TIMEOUT_MS;
            let settled = false;
            const finishResolve = (res: UploadResult) => {
              if (settled) return;
              settled = true;
              cleanupListeners();
              resolve(res);
            };
            const finishReject = (err: Error) => {
              if (settled) return;
              settled = true;
              cleanupListeners();
              reject(err);
            };

            const handleOffline = () => {
              xhr.abort();
              finishReject(new Error('Koneksi internet terputus saat mengunggah.'));
            };
            window.addEventListener('offline', handleOffline);
            activeXhrsRef.current.add(xhr);

            const cleanupListeners = () => {
              window.removeEventListener('offline', handleOffline);
              activeXhrsRef.current.delete(xhr);
            };

            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable) {
                const percent = Math.round((event.loaded / event.total) * 100);
                updateUpload({ progress: percent });
              }
            };

            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                try {
                  const response = JSON.parse(xhr.responseText);
                  if (response.success) finishResolve(response);
                  else finishReject(new Error(response.error || 'Upload gagal'));
                } catch {
                  finishReject(new Error('Respons server tidak valid.'));
                }
              } else {
                finishReject(new Error(parseServerErrorMessage(xhr.responseText, xhr.status)));
              }
            };

            xhr.onerror = () => {
              finishReject(new Error('Koneksi jaringan terputus saat mengunggah. Periksa internet lalu coba lagi.'));
            };

            xhr.ontimeout = () => {
              finishReject(new Error('Waktu unggah habis (koneksi terlalu lambat). Silakan coba lagi.'));
            };

            xhr.onabort = () => {
              finishReject(new Error('Unggahan dibatalkan.'));
            };

            const params = new URLSearchParams({
              folder: `assets/explorer/${targetParentId || 'root'}`,
            });
            if (videoWasClientProcessed) {
              params.set('skipMainVideoOptimization', '1');
            }
            xhr.open('POST', `/api/admin/upload?${params.toString()}`);
            xhr.setRequestHeader('x-csrf-token', getWritableCsrfToken(csrfToken));
            xhr.send(formData);
          });

          let uploadedAsset: UploadResult | null = null;
          let registered = false;
          try {
            const uploadResult = await uploadPromise;
            uploadedAsset = uploadResult;

            // 2. Register in Explorer DB
            updateUpload({ status: 'registering', progress: 100 });

            const registeredName = uploadResult.finalFilename || fileToUpload.name;
            const dotIdx = registeredName.lastIndexOf('.');
            const actualExtension =
              dotIdx > 0 ? registeredName.slice(dotIdx + 1).toLowerCase() : '';
            const storedSize =
              uploadResult.videoStats?.optimizedSize ??
              uploadResult.imageStats?.optimizedSize ??
              uploadResult.audioStats?.optimizedSize ??
              fileToUpload.size;

            const explorerRes = await fetch('/api/explorer', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-csrf-token': getWritableCsrfToken(csrfToken),
              },
              body: JSON.stringify({
                type: 'file',
                parentId: targetParentId || null,
                name: truncateExplorerName(file.name),
                url: uploadResult.url,
                previewUrl: uploadResult.previewUrl,
                thumbnailUrl: uploadResult.posterUrl,
                storageKey: uploadResult.storagePath,
                previewKey: uploadResult.previewPath,
                thumbnailKey: uploadResult.posterPath,
                mimeType: uploadResult.contentType || fileToUpload.type,
                originalName: file.name,
                fileType: getFileKind(uploadResult.contentType || fileToUpload.type, file.name),
                size: storedSize,
                metadata: {
                  extension: actualExtension,
                  actualExtension,
                  ownedBy: 'explorer',
                },
              }),
            });

            const explorerPayload = await explorerRes.json().catch(() => null);

            if (explorerRes.ok && explorerPayload?.success && explorerPayload.data) {
              registered = true;
              const createdFile = explorerPayload.data as AnyExplorerNode;
              if (
                !isUnmountedRef.current &&
                createdFile.type === 'file' &&
                createdFile.parentId === (currentParentIdRef.current || null)
              ) {
                setNodes((prev) =>
                  prev.some((node) => node.id === createdFile.id) ? prev : [...prev, createdFile]
                );
              }
              updateUpload({ status: 'success' });
              if (validFiles.length === 1 && !isUnmountedRef.current) {
                showSuccess(`"${truncateExplorerName(file.name)}" selesai diunggah ke Folder Project.`);
              }
              setTimeout(() => {
                if (isUnmountedRef.current) return;
                setActiveUploads((prev) => {
                  const next = { ...prev };
                  delete next[uploadId];
                  return next;
                });
              }, 3000);
            } else {
              throw new Error(explorerPayload?.error || 'Gagal mendaftarkan berkas ke database.');
            }
          } catch (innerErr) {
            if (uploadedAsset && !registered) {
              await cleanupUploadedAssets(uploadedAsset);
            }
            throw innerErr;
          }
        } catch (err) {
          if (isUnmountedRef.current) return;
          const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah.';
          console.error(`[Upload Error ${uploadId}]:`, err);
          updateUpload({ status: 'error', error: message, progress: 0 });
          if (validFiles.length <= 2) {
            showError(`Gagal unggah "${file.name}": ${message}`);
          }

          setTimeout(() => {
            if (isUnmountedRef.current) return;
            setActiveUploads((prev) => {
              const next = { ...prev };
              delete next[uploadId];
              return next;
            });
          }, 5000);
        } finally {
          pendingNamesRef.current.delete(trackingKey);
          writePendingUploadsToStorage(
            Array.from(pendingNamesRef.current).map((item) => item.slice(item.indexOf(':') + 1))
          );
        }
      });

      const results = await Promise.allSettled(uploadPromises);
      if (validFiles.length > 1 && !isUnmountedRef.current) {
        const failedCount = results.filter((r) => r.status === 'rejected').length;
        const okCount = validFiles.length - failedCount;
        if (okCount > 0) {
          showSuccess(`${okCount} berkas selesai diunggah (${getCompressionPresetLabel(compressionPreset)}).`);
        }
        if (failedCount > 0) {
          showError(`${failedCount} berkas gagal diunggah.`);
        }
      }

      if (!isUnmountedRef.current) {
        await fetchNodes(currentParentIdRef.current);
      }
      activeBatchesRef.current = Math.max(0, activeBatchesRef.current - 1);
      if (activeBatchesRef.current === 0) {
        setIsUploading(false);
      }
    },
    [
      chooseCompressionPreset,
      cleanupUploadedAssets,
      compressVideo,
      csrfToken,
      fetchNodes,
      setNodes,
      showError,
      showSuccess,
      showWarning,
    ]
  );

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const filesArray = Array.from(files);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await processFiles(filesArray);
    },
    [processFiles]
  );

  return {
    fileInputRef,
    isUploading,
    activeUploads,
    interruptedUploads,
    dismissInterruptedUploads,
    handleUploadFile,
    handleFileChange,
    processFiles,
  };
}
