'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Camera, GripVertical, Pencil, Trash2 } from 'lucide-react';
import type { AboutPhotoGallery, PhotoGalleryItem } from '@/types/about';
import { buildPhotoGalleryFilename, resolveAboutPhotoGallery } from '@/constants/photoGallery';
import AdminFileUpload from '@/app/workspace/components/AdminFileUpload';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { extractStoragePath } from '@/lib/media';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';

interface GalleryManagerProps {
  gallery?: AboutPhotoGallery | null;
  onSave: (gallery: AboutPhotoGallery) => Promise<SaveResult | boolean | void> | void;
}

const MAX_GALLERY_PHOTOS = 60;

async function purgeUploadedGalleryAsset(url: string, csrfToken?: string | null) {
  try {
    const path = extractStoragePath(url);
    if (!path || url.startsWith('blob:')) return;
    const token = getWritableCsrfToken(csrfToken);
    const response = await fetch(`/api/admin/upload?path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: token ? { 'x-csrf-token': token } : undefined,
    });
    if (!response.ok) {
      throw new Error(`Delete failed with status ${response.status}`);
    }
  } catch (error) {
    console.warn('[GalleryManager] Gagal menghapus foto sementara:', error);
  }
}

interface SortablePhotoCardProps {
  photo: PhotoGalleryItem;
  isSelected: boolean;
  onSelect: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
  onUpdateMeta: (field: 'caption' | 'location', value: string) => void;
  onCommitMeta: () => void;
}

function SortablePhotoCard({
  photo,
  isSelected,
  onSelect,
  onToggleStatus,
  onDelete,
  onUpdateMeta,
  onCommitMeta,
}: SortablePhotoCardProps) {
  const [imgError, setImgError] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: photo.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isPublic = photo.isActive !== false;
  const inputClass =
    'h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex flex-col overflow-hidden rounded-lg border transition-colors ${
        isSelected ? 'border-[#1E45FB] bg-[#F8F8F6]/60' : 'border-zinc-200 bg-white'
      } ${isDragging ? 'z-20 opacity-90 shadow-md' : ''} ${!isPublic ? 'opacity-65' : ''}`}
    >
      {/* Bar Atas Kartu: Drag Handle + Toggle Publik/Draf + Hapus */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-2.5 py-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Geser urutan foto"
          title="Seret untuk atur urutan"
          className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-grab items-center justify-center border-0 bg-transparent text-[#64646E] transition-colors hover:text-[#1E45FB] active:cursor-grabbing focus-visible:underline"
        >
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              aria-label={`Ubah status foto ke ${isPublic ? 'Draf' : 'Publik'}`}
              onClick={onToggleStatus}
              className={`relative inline-flex h-4 w-7 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                isPublic ? 'bg-emerald-600' : 'bg-zinc-300'
              }`}
            >
              <span
                aria-hidden="true"
                className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                  isPublic ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
            <span
              className={`text-[11px] font-semibold ${
                isPublic ? 'text-emerald-700' : 'text-[#64646E]'
              }`}
            >
              {isPublic ? 'Publik' : 'Draf'}
            </span>
          </div>

          <button
            type="button"
            onClick={onDelete}
            aria-label="Hapus foto"
            title="Hapus foto"
            className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Preview Foto — klik untuk edit caption */}
      <button
        type="button"
        onClick={onSelect}
        className="relative aspect-[4/5] w-full min-h-0 min-w-0 cursor-pointer overflow-hidden border-0 bg-zinc-100 p-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E45FB]"
        aria-label={isSelected ? 'Tutup edit caption foto' : 'Edit caption foto'}
      >
        {!imgError && photo.url ? (
          <Image
            src={photo.url}
            alt={photo.caption || 'Foto galeri pribadi'}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            unoptimized
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-zinc-400">
            <Camera className="h-6 w-6" aria-hidden="true" />
            <span className="text-[11px]">Foto tidak termuat</span>
          </div>
        )}
      </button>

      {/* Footer Kartu: Ringkasan Caption atau Inline Editor */}
      {isSelected ? (
        <div className="space-y-2 border-t border-zinc-200 p-3">
          <div>
            <label htmlFor={`photo-caption-${photo.id}`} className="sr-only">
              Caption foto
            </label>
            <input
              id={`photo-caption-${photo.id}`}
              type="text"
              maxLength={300}
              value={photo.caption || ''}
              onChange={(e) => onUpdateMeta('caption', e.target.value)}
              onBlur={onCommitMeta}
              placeholder="Tulis caption singkat..."
              className={inputClass}
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label htmlFor={`photo-location-${photo.id}`} className="sr-only">
                Lokasi atau tahun foto
              </label>
              <input
                id={`photo-location-${photo.id}`}
                type="text"
                maxLength={120}
                value={photo.location || ''}
                onChange={(e) => onUpdateMeta('location', e.target.value)}
                onBlur={onCommitMeta}
                placeholder="Lokasi · Tahun (opsional)"
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onCommitMeta();
                onSelect();
              }}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-1 text-xs font-semibold text-[#1E45FB] hover:text-[#1637D8] focus-visible:underline"
            >
              Selesai
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className="flex w-full min-h-0 min-w-0 cursor-pointer items-start justify-between gap-2 border-0 bg-transparent px-3 py-2.5 text-left transition-colors hover:text-[#1E45FB] focus-visible:underline"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[#0D0D10]">
              {photo.caption || <span className="text-[#64646E]">Tambah caption...</span>}
            </p>
            {photo.location && (
              <p className="mt-0.5 truncate font-mono text-[10.5px] text-[#64646E]">
                {photo.location}
              </p>
            )}
          </div>
          <Pencil className="mt-0.5 h-3 w-3 flex-shrink-0 text-[#64646E]" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default function GalleryManager({ gallery, onSave }: GalleryManagerProps) {
  const { confirm } = useConfirm();
  const { csrfToken } = useAdminAuth();
  const [state, setState] = useState<AboutPhotoGallery>(() => resolveAboutPhotoGallery(gallery));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const saveBar = useSaveBar();
  const stateRef = useRef<AboutPhotoGallery>(resolveAboutPhotoGallery(gallery));
  const lastCommittedRef = useRef<AboutPhotoGallery>(resolveAboutPhotoGallery(gallery));
  const pendingRetryRef = useRef<AboutPhotoGallery | null>(null);
  const sessionUploadsRef = useRef<Set<string>>(new Set());
  const csrfTokenRef = useRef(csrfToken);
  const inFlightRef = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    csrfTokenRef.current = csrfToken;
  }, [csrfToken]);

  useEffect(() => {
    const sessionUploads = sessionUploadsRef.current;
    return () => {
      if (inFlightRef.current > 0) return;
      const leftovers = Array.from(sessionUploads);
      sessionUploads.clear();
      leftovers.forEach((url) => void purgeUploadedGalleryAsset(url, csrfTokenRef.current));
    };
  }, []);

  const purgeUploadedUrl = useCallback((url: string) => {
    void purgeUploadedGalleryAsset(url, csrfTokenRef.current);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const persistGallery = useCallback(
    async (next: AboutPhotoGallery, options?: { rollbackOnError?: boolean }) => {
      const normalized: AboutPhotoGallery = {
        ...next,
        photos: next.photos.slice(0, MAX_GALLERY_PHOTOS).map((photo, idx) => ({
          ...photo,
          order: idx + 1,
        })),
      };
      if (JSON.stringify(normalized) === JSON.stringify(lastCommittedRef.current)) {
        return;
      }
      stateRef.current = normalized;
      setState(normalized);
      pendingRetryRef.current = normalized;
      inFlightRef.current += 1;
      let result: SaveResult;
      try {
        result = await saveBar.runSave(async () => onSave(normalized), {
          allowSupersede: true,
        });
      } finally {
        inFlightRef.current -= 1;
      }
      if (result.superseded) {
        return;
      }
      const persistedUrls = new Set(normalized.photos.map((photo) => photo.url));
      if (result.ok) {
        lastCommittedRef.current = normalized;
        pendingRetryRef.current = null;
        for (const url of Array.from(sessionUploadsRef.current)) {
          sessionUploadsRef.current.delete(url);
          if (!persistedUrls.has(url)) {
            purgeUploadedUrl(url);
          }
        }
        return;
      }
      // Gagal simpan: bersihkan upload sesi ini yang tidak ada di snapshot
      // yang dipertahankan (rollback atau state terbaru saat retry manual).
      const retainedUrls =
        options?.rollbackOnError !== false
          ? new Set(lastCommittedRef.current.photos.map((photo) => photo.url))
          : persistedUrls;
      for (const url of Array.from(sessionUploadsRef.current)) {
        if (!retainedUrls.has(url)) {
          sessionUploadsRef.current.delete(url);
          purgeUploadedUrl(url);
        }
      }
      if (options?.rollbackOnError !== false) {
        stateRef.current = lastCommittedRef.current;
        setState(lastCommittedRef.current);
      }
    },
    [onSave, purgeUploadedUrl, saveBar]
  );

  const isEnabled = state.enabled !== false;
  const publicCount = state.photos.filter((p) => p.isActive !== false).length;
  const draftCount = state.photos.length - publicCount;
  const remainingSlots = Math.max(0, MAX_GALLERY_PHOTOS - state.photos.length);

  const handleToggleEnabled = () => {
    const current = stateRef.current;
    void persistGallery({ ...current, enabled: current.enabled === false });
  };

  const handleUploadedUrls = (urls: string[]) => {
    if (!urls.length) return;
    const current = stateRef.current;
    const slotsLeft = Math.max(0, MAX_GALLERY_PHOTOS - current.photos.length);
    const acceptedUrls = urls.slice(0, slotsLeft);
    urls.slice(slotsLeft).forEach((url) => purgeUploadedUrl(url));
    if (!acceptedUrls.length) return;
    acceptedUrls.forEach((url) => sessionUploadsRef.current.add(url));
    const baseName = buildPhotoGalleryFilename();
    const nowIso = new Date().toISOString();
    const newItems: PhotoGalleryItem[] = acceptedUrls.map((url, idx) => ({
      id: `${baseName}-${crypto.randomUUID().slice(0, 6)}`,
      url,
      caption: '',
      location: '',
      order: idx + 1,
      isActive: true,
      createdAt: nowIso,
    }));
    void persistGallery({
      ...current,
      photos: [...newItems, ...current.photos],
    });
  };

  const handleTogglePhotoStatus = (id: string) => {
    const current = stateRef.current;
    const nextPhotos = current.photos.map((photo) =>
      photo.id === id ? { ...photo, isActive: photo.isActive === false } : photo
    );
    void persistGallery({ ...current, photos: nextPhotos });
  };

  const handleDeletePhoto = async (photo: PhotoGalleryItem) => {
    const ok = await confirm({
      title: 'Hapus foto ini?',
      message: photo.caption
        ? `Foto "${photo.caption}" akan dihapus dari Galeri Foto.`
        : 'Foto ini akan dihapus permanen dari Galeri Foto.',
      confirmText: 'Hapus',
      cancelText: 'Batal',
      tone: 'danger',
    });
    if (!ok) return;
    if (selectedId === photo.id) setSelectedId(null);
    const current = stateRef.current;
    const nextPhotos = current.photos.filter((item) => item.id !== photo.id);
    void persistGallery({ ...current, photos: nextPhotos });
  };

  const handleUpdateMeta = (id: string, field: 'caption' | 'location', value: string) => {
    saveBar.markDirty();
    setState((prev) => {
      const next = {
        ...prev,
        photos: prev.photos.map((photo) =>
          photo.id === id ? { ...photo, [field]: value } : photo
        ),
      };
      stateRef.current = next;
      return next;
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const current = stateRef.current;
    const oldIndex = current.photos.findIndex((p) => p.id === active.id);
    const newIndex = current.photos.findIndex((p) => p.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(current.photos, oldIndex, newIndex);
    void persistGallery({ ...current, photos: reordered });
  };

  return (
    <div className="space-y-6">
      {/* Bar Kontrol Atas: Toggle On/Off + Counter + Unggah Foto */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-zinc-200 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={isEnabled}
            aria-label="Tampilkan Galeri Foto di halaman About"
            onClick={handleToggleEnabled}
            className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
              isEnabled ? 'bg-[#1E45FB]' : 'bg-zinc-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                isEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span
                className="text-xs font-bold text-[#0D0D10]"
                title={
                  isEnabled
                    ? 'Aktif — pengunjung dapat melihat galeri foto pribadimu.'
                    : 'Disembunyikan — tab Galeri Foto tidak tampil di situs publik.'
                }
              >
                Tampilkan di halaman About
              </span>
              <span className="font-mono text-[11px] text-[#64646E]">
                {state.photos.length} foto · {publicCount} publik · {draftCount} draf
              </span>
            </div>
            <span className="sr-only">
              {isEnabled
                ? 'Aktif — pengunjung dapat melihat galeri foto pribadimu.'
                : 'Disembunyikan — tab Galeri Foto tidak tampil di situs publik.'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {remainingSlots > 0 ? (
            <AdminFileUpload
              variant="button"
              buttonLabel="Unggah Foto"
              accept="image/*"
              multiple
              maxFiles={Math.min(10, remainingSlots)}
              maxSize={10}
              folder="about-gallery"
              onUpload={handleUploadedUrls}
            />
          ) : (
            <span className="text-xs font-medium text-[#64646E]">
              Maksimal {MAX_GALLERY_PHOTOS} foto tercapai
            </span>
          )}
        </div>
      </div>

      <p
        className="sr-only"
        title="Seret handle di pojok kiri kartu untuk atur urutan. Klik foto untuk menulis caption dan lokasi."
      >
        Seret handle di pojok kiri kartu untuk atur urutan · Klik foto untuk menulis caption &amp;
        lokasi. Nama file unggahan otomatis dirapikan.
      </p>

      {/* Grid Foto Interaktif ala Apple Photos */}
      <div className={`transition-opacity ${isEnabled ? 'opacity-100' : 'opacity-55'}`}>
        {state.photos.length > 0 ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={state.photos.map((p) => p.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {state.photos.map((photo) => (
                  <SortablePhotoCard
                    key={photo.id}
                    photo={photo}
                    isSelected={selectedId === photo.id}
                    onSelect={() =>
                      setSelectedId((prev) => (prev === photo.id ? null : photo.id))
                    }
                    onToggleStatus={() => handleTogglePhotoStatus(photo.id)}
                    onDelete={() => void handleDeletePhoto(photo)}
                    onUpdateMeta={(field, value) => handleUpdateMeta(photo.id, field, value)}
                    onCommitMeta={() => void persistGallery(stateRef.current, { rollbackOnError: false })}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 border-y border-zinc-200 py-14 text-center">
            <Camera className="h-7 w-7 text-zinc-400" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0D0D10]">Belum ada foto di galeri</p>
              <p className="text-xs text-[#64646E]">
                Klik <strong>Unggah Foto</strong> di atas untuk menambahkan potret pribadi atau
                momen candid-mu.
              </p>
            </div>
          </div>
        )}
      </div>

      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Perubahan Galeri Foto belum disimpan"
        savingLabel="Menyimpan Galeri Foto…"
        savedLabel="Galeri Foto tersimpan"
        onSave={() => {
          if (pendingRetryRef.current) {
            void persistGallery(pendingRetryRef.current, { rollbackOnError: false });
          } else {
            void persistGallery(stateRef.current, { rollbackOnError: false });
          }
        }}
        onDismissError={saveBar.dismissToIdle}
      />
    </div>
  );
}
