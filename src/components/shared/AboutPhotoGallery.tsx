'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PhotoGalleryItem } from '@/types/about';

interface AboutPhotoGalleryProps {
  photos: PhotoGalleryItem[];
  heading?: string;
  subheading?: string;
  theme?: 'light' | 'dark' | 'editorial';
  columns?: 2 | 3;
}

/**
 * Editorial Masonry Photo Gallery + Lightbox Zoom (Opsi P1).
 * Menampilkan foto pribadi dengan proporsi aslinya (portrait & landscape utuh)
 * dan mendukung navigasi Lightbox keyboard (Esc, ArrowLeft, ArrowRight).
 */
export function AboutPhotoGallery({
  photos,
  heading,
  subheading,
  theme = 'light',
  columns = 2,
}: AboutPhotoGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const visiblePhotos = photos.filter((p) => p.isActive !== false && Boolean(p.url?.trim()));

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setLightboxIndex(null);
      } else if (event.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % visiblePhotos.length
        );
      } else if (event.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + visiblePhotos.length) % visiblePhotos.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, visiblePhotos.length]);

  if (visiblePhotos.length === 0) return null;

  const isDark = theme === 'dark';
  const isEditorial = theme === 'editorial';
  const columnClasses =
    columns === 3 ? 'columns-1 gap-4 sm:columns-2 lg:columns-3' : 'columns-1 gap-3.5 sm:columns-2';

  const activePhoto =
    lightboxIndex !== null && visiblePhotos[lightboxIndex] ? visiblePhotos[lightboxIndex] : null;

  return (
    <div className="min-w-0 space-y-5 [&_button]:!min-h-0 [&_button]:!min-w-0">
      {(heading || subheading) && (
        <div className="space-y-1">
          {heading && (
            <h2
              className={`text-xl font-bold tracking-tight ${
                isDark ? 'text-white' : isEditorial ? 'text-[#15130f]' : 'text-gray-900'
              }`}
            >
              {heading}
            </h2>
          )}
          {subheading && (
            <p
              className={`text-xs leading-relaxed ${
                isDark ? 'text-neutral-400' : isEditorial ? 'text-[#1c1a17]/70' : 'text-gray-500'
              }`}
            >
              {subheading}
            </p>
          )}
        </div>
      )}

      {/* Editorial Masonry Grid */}
      <div className={columnClasses}>
        {visiblePhotos.map((photo, index) => (
          <figure key={photo.id || index} className="mb-4 break-inside-avoid">
            <button
              type="button"
              onClick={() => setLightboxIndex(index)}
              className={`group block w-full min-h-0 min-w-0 cursor-zoom-in overflow-hidden rounded-xl border p-0 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                isDark
                  ? 'border-white/10 bg-white/5 hover:border-white/25'
                  : isEditorial
                    ? 'border-[#1c1a17]/15 bg-white/60 hover:border-[#1c1a17]/40'
                    : 'border-gray-200/80 bg-gray-50 hover:border-gray-400'
              }`}
              aria-label={photo.caption ? `Perbesar foto: ${photo.caption}` : 'Perbesar foto'}
            >
              {failedUrls[photo.url] ? (
                <div
                  className={`flex aspect-[4/5] w-full flex-col items-center justify-center gap-1.5 ${
                    isDark ? 'text-white/40' : 'text-gray-400'
                  }`}
                >
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <span className="text-[11px]">Foto tidak tersedia</span>
                </div>
              ) : (
                <img
                  src={photo.url}
                  alt={photo.caption || 'Foto galeri pribadi'}
                  loading="lazy"
                  onError={() => setFailedUrls((prev) => ({ ...prev, [photo.url]: true }))}
                  className="block h-auto w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                />
              )}
            </button>
            {(photo.caption || photo.location) && (
              <figcaption className="mt-2 px-0.5">
                {photo.caption && (
                  <p
                    className={`text-xs leading-snug ${
                      isDark ? 'text-neutral-200' : isEditorial ? 'text-[#15130f]' : 'text-gray-700'
                    }`}
                  >
                    {photo.caption}
                  </p>
                )}
                {photo.location && (
                  <p
                    className={`mt-0.5 font-mono text-[10px] ${
                      isDark
                        ? 'text-neutral-500'
                        : isEditorial
                          ? 'text-[#1c1a17]/55'
                          : 'text-gray-400'
                    }`}
                  >
                    {photo.location}
                  </p>
                )}
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      {/* Lightbox Zoom Modal */}
      {activePhoto &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau foto layar penuh"
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-sm [&_button]:!min-h-0 [&_button]:!min-w-0 md:p-8"
          >
            <button
              type="button"
              aria-label="Tutup pratinjau foto"
              onClick={() => setLightboxIndex(null)}
              className="fixed inset-0 z-0 h-full w-full min-h-0 min-w-0 cursor-default border-0 bg-transparent p-0"
              tabIndex={-1}
            />

            {/* Top bar: counter & close */}
            <div className="relative z-10 mb-3 flex w-full max-w-5xl items-center justify-between text-white/80">
              <span className="font-mono text-xs">
                {(lightboxIndex ?? 0) + 1} / {visiblePhotos.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Tutup pratinjau foto"
                className="inline-flex h-9 w-9 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Image + Prev/Next */}
            <div className="relative z-10 flex max-h-[78vh] w-full max-w-5xl flex-1 items-center justify-center">
              {visiblePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null
                        ? null
                        : (prev - 1 + visiblePhotos.length) % visiblePhotos.length
                    )
                  }
                  aria-label="Foto sebelumnya"
                  className="absolute left-0 z-10 inline-flex h-10 w-10 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 bg-black/55 text-white transition-colors hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              )}

              <img
                src={activePhoto.url}
                alt={activePhoto.caption || 'Foto galeri pribadi'}
                className="max-h-[76vh] max-w-full rounded-lg object-contain"
              />

              {visiblePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? null : (prev + 1) % visiblePhotos.length
                    )
                  }
                  aria-label="Foto berikutnya"
                  className="absolute right-0 z-10 inline-flex h-10 w-10 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 bg-black/55 text-white transition-colors hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Caption */}
            {(activePhoto.caption || activePhoto.location) && (
              <div className="relative z-10 mt-3 max-w-2xl text-center">
                {activePhoto.caption && (
                  <p className="text-sm font-medium text-white">{activePhoto.caption}</p>
                )}
                {activePhoto.location && (
                  <p className="mt-0.5 font-mono text-xs text-white/60">{activePhoto.location}</p>
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
