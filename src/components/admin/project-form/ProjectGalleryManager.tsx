'use client';
/**
 * Project Gallery Manager — Pengelola galeri media Showcase.
 *
 * Mendukung unggah banyak berkas sekaligus (batch) dengan 1 dialog preset
 * kompresi, pengelompokan grup galeri, serta konfirmasi hapus grup.
 *
 * @module components/admin/project-form/ProjectGalleryManager
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { FolderPlus, Image as ImageIcon, Plus } from 'lucide-react';
import { useStorageUpload } from '@/app/workspace/components/file-upload/hooks/useStorageUpload';
import { useFFmpeg } from '@/app/workspace/components/file-upload/hooks/useFFmpeg';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import {
  MAX_FORMDATA_VIDEO_BYTES,
  isCompressibleImage,
  type CompressionPresetId,
} from '@/lib/media/compressionPresets';
import { compressImageFile } from '@/lib/media/clientImageCompress';
import { ProjectFormData } from '@/hooks/useProjectForm';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useToast } from '@/contexts/ToastContext';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import GalleryItemComponent from './components/GalleryItem';
import GalleryGroupComponent from './components/GalleryGroup';
import { useConfirm } from '@/components/admin/ConfirmDialog';

const MAX_GALLERY_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_GALLERY_RAW_VIDEO_BYTES = 200 * 1024 * 1024;

interface ProjectGalleryManagerProps {
  formData: ProjectFormData;
  addGalleryItem: (url: string) => boolean;
  removeGalleryItem: (index: number) => void;
  toggleGalleryItem: (index: number) => void;
  addGalleryGroup: (name: string) => void;
  removeGalleryGroup: (groupId: string) => void;
  addGalleryItemToGroup: (groupId: string, url: string) => boolean;
  removeGalleryItemFromGroup: (groupId: string, itemIndex: number) => void;
  toggleGalleryItemInGroup: (groupId: string, itemIndex: number) => void;
  updateGroupName: (groupId: string, name: string) => void;
  onNewUpload?: (url: string) => void;
  onUploadingChange?: (isUploading: boolean) => void;
}

export default function ProjectGalleryManager(props: ProjectGalleryManagerProps) {
  const { csrfToken } = useAdminAuth();
  const { upload } = useStorageUpload({
    folder: 'projects',
    csrfToken: getWritableCsrfToken(csrfToken),
  });
  const { confirm, prompt } = useConfirm();
  const { showSuccess, showError, showWarning } = useToast();
  const { chooseCompressionPreset } = useCompressionPreset();
  const ignoreStatus = useCallback(() => undefined, []);
  const { compressVideo } = useFFmpeg(ignoreStatus);
  const [uploadState, setUploadState] = React.useState<{
    current: number;
    total: number;
    percent: number;
  } | null>(null);
  const isBusyRef = useRef(false);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  const clearFinishTimer = () => {
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  };

  const finishProgress = (total: number) => {
    clearFinishTimer();
    setUploadState({ current: total, total, percent: 100 });
    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      setUploadState(null);
    }, 650);
  };

  const filterValidGalleryFiles = (fileList: FileList | null): File[] => {
    if (!fileList || fileList.length === 0) return [];
    const valid: File[] = [];
    const skipped: string[] = [];
    for (const file of Array.from(fileList)) {
      if (file.size <= 0) {
        skipped.push(`${file.name} (kosong)`);
        continue;
      }
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');
      if (!isImage && !isVideo) {
        skipped.push(`${file.name} (format tidak didukung)`);
        continue;
      }
      if (isImage && file.size > MAX_GALLERY_IMAGE_BYTES) {
        skipped.push(`${file.name} (> 30 MB)`);
        continue;
      }
      if (isVideo && file.size > MAX_GALLERY_RAW_VIDEO_BYTES) {
        skipped.push(`${file.name} (> 200 MB)`);
        continue;
      }
      valid.push(file);
    }
    if (skipped.length === 1) {
      showError(`"${skipped[0]}" dilewati.`);
    } else if (skipped.length > 1) {
      showError(`${skipped.length} berkas dilewati (${skipped.slice(0, 2).join(', ')}${skipped.length > 2 ? ', …' : ''}).`);
    }
    return valid;
  };

  const prepareSingleFile = async (
    file: File,
    preset: CompressionPresetId,
    index: number,
    total: number
  ): Promise<{ ok: true; file: File; compressionFallback: boolean } | { ok: false; error: string }> => {
    let prepared: File = file;
    let compressionFallback = false;
    const isVideo = file.type.startsWith('video/');

    if (preset !== 'original' && isCompressibleImage(file)) {
      try {
        const compressedImg = await compressImageFile(file, preset, 'default');
        prepared = compressedImg.file;
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Gagal memproses gambar "${file.name}".`;
        return { ok: false, error: msg };
      }
    } else if (preset !== 'original' && isVideo) {
      try {
        prepared = await compressVideo(
          file,
          (p) =>
            setUploadState({
              current: index + 1,
              total,
              percent: Math.min(70, Math.round(p * 0.7)),
            }),
          { compressionPreset: preset, context: 'default' }
        );
      } catch (err) {
        console.warn('[ProjectGalleryManager] Kompresi video gagal, unggah asli:', err);
        compressionFallback = true;
      }
    }

    if (prepared.type.startsWith('video/') && prepared.size > MAX_FORMDATA_VIDEO_BYTES) {
      return {
        ok: false,
        error: `Video "${file.name}" masih melewati batas 60 MB. Pilih preset lebih ringan atau potong durasi video.`,
      };
    }

    return { ok: true, file: prepared, compressionFallback };
  };

  const runGalleryBatchUpload = async (
    fileList: FileList | null,
    onDone: (url: string) => void
  ) => {
    if (isBusyRef.current) {
      showWarning('Tunggu unggahan sebelumnya selesai sebelum menambah media baru.');
      return;
    }

    const validFiles = filterValidGalleryFiles(fileList);
    if (validFiles.length === 0) return;

    isBusyRef.current = true;
    clearFinishTimer();
    try {
      const preset = await chooseCompressionPreset({
        files: validFiles,
        context: 'default',
        title:
          validFiles.length > 1
            ? `Pilih Kompresi untuk ${validFiles.length} Media Galeri`
            : 'Pilih Kompresi Media Galeri',
      });
      if (!preset) {
        setUploadState(null);
        return;
      }

      let uploadedCount = 0;
      let fallbackCount = 0;
      const failures: string[] = [];
      for (let i = 0; i < validFiles.length; i += 1) {
        const file = validFiles[i];
        setUploadState({ current: i + 1, total: validFiles.length, percent: 0 });

        try {
          const preparedResult = await prepareSingleFile(file, preset, i, validFiles.length);
          if (!preparedResult.ok) {
            failures.push(preparedResult.error);
            continue;
          }
          if (preparedResult.compressionFallback) fallbackCount += 1;
          const prepared = preparedResult.file;

          const isVideoPrepared = prepared.type.startsWith('video/');
          setUploadState({
            current: i + 1,
            total: validFiles.length,
            percent: isVideoPrepared ? 70 : 10,
          });

          const { url, success, error } = await upload(prepared, {
            onUploadProgress: (pct) => {
              setUploadState({
                current: i + 1,
                total: validFiles.length,
                percent: isVideoPrepared ? 70 + Math.round(pct * 0.3) : pct,
              });
            },
          });

          if (success && url) {
            onDone(url);
            uploadedCount += 1;
          } else {
            failures.push(`"${file.name}": ${error || 'gagal diunggah'}`);
          }
        } catch (fileErr) {
          const msg =
            fileErr instanceof Error ? fileErr.message : `Gagal mengunggah "${file.name}".`;
          failures.push(`"${file.name}": ${msg}`);
        }
      }

      if (fallbackCount > 0) {
        showWarning(
          `${fallbackCount} video diunggah tanpa kompresi karena mesin kompresi video sedang tidak tersedia.`
        );
      }
      if (uploadedCount > 0) {
        showSuccess(`${uploadedCount} media galeri selesai diunggah.`);
        finishProgress(validFiles.length);
      } else {
        setUploadState(null);
      }
      if (failures.length === 1) {
        showError(failures[0]);
      } else if (failures.length > 1) {
        showError(
          `${failures.length} media gagal diunggah: ${failures.slice(0, 2).join('; ')}${failures.length > 2 ? '; …' : ''}`
        );
      }
    } catch (batchErr) {
      setUploadState(null);
      showError(batchErr instanceof Error ? batchErr.message : 'Gagal mengunggah media galeri.');
    } finally {
      isBusyRef.current = false;
    }
  };

  const handleLooseUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    await runGalleryBatchUpload(files, (url) => {
      props.addGalleryItem(url);
      props.onNewUpload?.(url);
    });
    e.target.value = '';
  };

  const handleGroupUpload = async (groupId: string, files: FileList | null) => {
    await runGalleryBatchUpload(files, (url) => {
      props.addGalleryItemToGroup(groupId, url);
      props.onNewUpload?.(url);
    });
  };

  const handleRemoveGroup = async (groupId: string) => {
    const group = props.formData.galleryGroups.find((g) => g.id === groupId);
    if (group && group.items.length > 0) {
      const ok = await confirm({
        title: `Hapus grup "${group.name || 'Tanpa Nama'}"?`,
        message: `Grup ini berisi ${group.items.length} media. Menghapus grup akan melepas seluruh media di dalamnya dari showcase.`,
        confirmText: 'Hapus Grup',
        cancelText: 'Batal',
        tone: 'danger',
      });
      if (!ok) return;
    }
    props.removeGalleryGroup(groupId);
  };

  const isUploading = uploadState !== null;
  const onUploadingChangeRef = useRef(props.onUploadingChange);
  useEffect(() => {
    onUploadingChangeRef.current = props.onUploadingChange;
  }, [props.onUploadingChange]);
  useEffect(() => {
    onUploadingChangeRef.current?.(isUploading);
  }, [isUploading]);
  useEffect(() => {
    return () => {
      onUploadingChangeRef.current?.(false);
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#64646E]">
          Tambahkan gambar atau video pendukung. Kamu bisa memilih banyak berkas sekaligus.
        </p>
      </div>

      {/* Toolbar Aksi Galeri — tinggi identik h-9 untuk kedua tombol */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label
          className={`flex h-9 min-h-0 items-center justify-center gap-1.5 rounded-md border border-[#1E45FB] px-3 text-xs font-semibold transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1E45FB] ${isUploading
            ? 'cursor-not-allowed border-zinc-300 bg-[#F8F8F6] text-[#64646E]'
            : 'cursor-pointer bg-[#1E45FB] text-white hover:bg-[#1637D8]'
            }`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {uploadState
              ? `Mengunggah ${uploadState.current}/${uploadState.total} (${uploadState.percent}%)`
              : 'Unggah Media Galeri'}
          </span>
          <input
            type="file"
            className="sr-only"
            disabled={isUploading}
            multiple
            onChange={(event) => void handleLooseUpload(event)}
            accept="image/*,video/*"
          />
        </label>

        <button
          type="button"
          onClick={async () => {
            const name = await prompt({
              title: 'Buat grup galeri',
              message: 'Kelompokkan media berdasarkan topik (mis. Sketsa Awal, Tampilan Mobile).',
              defaultValue: 'Grup Baru',
              placeholder: 'Nama grup',
              confirmText: 'Buat Grup',
              maxLength: 80,
            });
            if (name) props.addGalleryGroup(name);
          }}
          className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 text-xs font-semibold text-[#0D0D10] transition-colors hover:border-[#1E45FB] hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Buat Grup Galeri</span>
        </button>
      </div>

      {uploadState && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200"
          role="progressbar"
          aria-valuenow={uploadState.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progres unggah media galeri"
        >
          <div
            className="h-full origin-left bg-[#1E45FB] transition-transform duration-200"
            style={{ transform: `scaleX(${Math.max(0.02, uploadState.percent / 100)})` }}
          />
        </div>
      )}

      {/* Daftar Media Galeri */}
      <div className="space-y-4">
        {props.formData.galleryItems && props.formData.galleryItems.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {props.formData.galleryItems.map((item, index) => (
              <GalleryItemComponent
                key={`single-${index}`}
                item={item}
                onRemove={() => props.removeGalleryItem(index)}
                onToggleActive={() => props.toggleGalleryItem(index)}
              />
            ))}
          </div>
        )}

        {props.formData.galleryGroups?.map((group, gIdx) => (
          <GalleryGroupComponent
            key={`group-${group.id || gIdx}`}
            group={group}
            index={gIdx}
            disabled={isUploading}
            onRemove={(id) => void handleRemoveGroup(id)}
            onUpdateName={(id, name) => props.updateGroupName(id, name)}
            onAddFiles={(id, files) => void handleGroupUpload(id, files)}
            onRemoveItem={(id, itemIdx) => props.removeGalleryItemFromGroup(id, itemIdx)}
            onToggleItemActive={(id, itemIdx) => props.toggleGalleryItemInGroup(id, itemIdx)}
          />
        ))}

        {!props.formData.galleryItems?.length && !props.formData.galleryGroups?.length && (
          <div className="flex flex-col items-center justify-center rounded-lg border-[1.5px] border-dashed border-[#0D0D10]/30 bg-[#F8F8F6] px-4 py-10 text-center">
            <ImageIcon className="mb-2 h-7 w-7 text-[#64646E]" aria-hidden="true" />
            <p className="text-xs font-bold text-[#0D0D10]">Belum ada media galeri</p>
            <p className="mt-0.5 text-xs text-[#64646E]">
              Klik &ldquo;Unggah Media Galeri&rdquo; atau buat grup untuk menata banyak gambar.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
