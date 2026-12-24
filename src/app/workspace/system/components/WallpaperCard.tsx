import React, { useMemo } from 'react';
import Image from 'next/image';
import { Check, Droplet, Pencil, Play, Trash2, X } from 'lucide-react';
import { Wallpaper } from '@/types/about';
import { isVideoLink } from '@/lib/media';
import { buildOptimizedUrl } from './WallpaperManager';

interface WallpaperCardProps {
  wp: Wallpaper;
  isActive: boolean;
  isHovered: boolean;
  isRenaming: boolean;
  isBlurOpen: boolean;
  effectiveBlur: number;
  renameDraft: string;
  startTimeDraft: string;
  renameInputRef: React.MutableRefObject<HTMLInputElement | null>;
  priority: boolean;
  onSelect: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onStartRename: () => void;
  onRenameDraftChange: (value: string) => void;
  onStartTimeDraftChange: (value: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onToggleBlur: () => void;
  onBlurPreview: (value: number) => void;
  onBlurCommit: (value: number) => void;
  onCloseBlur: () => void;
  onDelete: () => void;
}

export default function WallpaperCard({
  wp,
  isActive,
  isHovered,
  isRenaming,
  isBlurOpen,
  effectiveBlur,
  renameDraft,
  startTimeDraft,
  renameInputRef,
  priority,
  onSelect,
  onMouseEnter,
  onMouseLeave,
  onStartRename,
  onRenameDraftChange,
  onStartTimeDraftChange,
  onCommitRename,
  onCancelRename,
  onToggleBlur,
  onBlurPreview,
  onBlurCommit,
  onCloseBlur,
  onDelete,
}: WallpaperCardProps) {
  const isVideo = useMemo(() => isVideoLink(wp.url), [wp.url]);
  const videoSrc = useMemo(() => {
    if (!isVideo) return wp.url;
    if (wp.startTime !== undefined) {
      const baseUrl = wp.url.split('#')[0];
      return `${baseUrl}#t=${wp.startTime}`;
    }
    return wp.url;
  }, [wp.url, wp.startTime, isVideo]);

  const shouldPlayVideo = isVideo && (isHovered || isActive);
  const optimizedImageSrc = useMemo(() => buildOptimizedUrl(wp.url), [wp.url]);
  const optimizedPosterSrc = useMemo(
    () => (wp.posterUrl ? buildOptimizedUrl(wp.posterUrl) : null),
    [wp.posterUrl]
  );

  // Terapkan preview blur langsung ke media kartu (scale 1.06 menghindari tepi transparan saat blur tinggi)
  const mediaBlurStyle: React.CSSProperties | undefined =
    effectiveBlur > 0
      ? { filter: `blur(${effectiveBlur}px)`, transform: 'scale(1.06)' }
      : undefined;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isActive}
      aria-label={`Pilih wallpaper ${wp.name || 'tanpa nama'}`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`group relative aspect-video cursor-pointer overflow-hidden rounded-xl border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
        isActive
          ? 'border-[#1E45FB] ring-2 ring-[#1E45FB]'
          : 'border-[#E6E6EC] hover:border-[#0D0D10]'
      }`}
    >
      {isVideo ? (
        shouldPlayVideo ? (
          <video
            src={videoSrc}
            poster={optimizedPosterSrc || undefined}
            muted
            loop
            autoPlay
            playsInline
            preload="metadata"
            style={mediaBlurStyle}
            className="h-full w-full object-cover transition-transform duration-300"
          />
        ) : (
          <>
            {optimizedPosterSrc ? (
              <Image
                src={optimizedPosterSrc}
                alt={wp.name || 'Pratinjau wallpaper'}
                fill
                sizes="(max-width: 768px) 100vw, 600px"
                quality={70}
                priority={priority}
                style={mediaBlurStyle}
                className="object-cover transition-transform duration-300"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gray-900">
                <Play size={32} className="text-white/70" />
              </div>
            )}
          </>
        )
      ) : (
        <Image
          src={optimizedImageSrc}
          alt={wp.name || 'Pratinjau wallpaper'}
          fill
          sizes="(max-width: 768px) 100vw, 600px"
          quality={70}
          priority={priority}
          style={mediaBlurStyle}
          className="object-cover transition-transform duration-300"
        />
      )}

      {/* Badge Kanan Atas: Aktif + Info Blur / Video */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5">
        {isVideo && !shouldPlayVideo && (
          <span className="inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
            <Play size={10} aria-hidden="true" />
            Video
          </span>
        )}
        {effectiveBlur > 0 && (
          <span className="inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm">
            <Droplet size={10} aria-hidden="true" />
            {effectiveBlur}px
          </span>
        )}
        {isActive && (
          <span className="inline-flex items-center gap-1 rounded-md bg-[#1E45FB] px-2 py-1 text-[10px] font-semibold text-white">
            <Check size={11} strokeWidth={3} aria-hidden="true" />
            Aktif
          </span>
        )}
      </div>

      {/* Baris Aksi Kiri Atas: Edit · Blur · Hapus */}
      {!isRenaming && (
        <div
          className={`absolute left-3 top-3 z-20 flex items-center gap-1.5 transition-opacity ${
            isBlurOpen || isActive ? 'opacity-100' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStartRename();
            }}
            aria-label={`Ubah nama wallpaper ${wp.name || ''}`.trim()}
            title="Ubah nama"
            className="inline-flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-[#1E45FB]"
          >
            <Pencil size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-expanded={isBlurOpen}
            onClick={(e) => {
              e.stopPropagation();
              onToggleBlur();
            }}
            aria-label={`Atur blur wallpaper ${wp.name || ''}`.trim()}
            title={`Atur blur (${effectiveBlur}px)`}
            className={`inline-flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 backdrop-blur-md transition-colors ${
              isBlurOpen || effectiveBlur > 0
                ? 'bg-[#1E45FB] text-white'
                : 'bg-black/55 text-white hover:bg-[#1E45FB]'
            }`}
          >
            <Droplet size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            aria-label={`Hapus wallpaper ${wp.name || ''}`.trim()}
            title="Hapus wallpaper"
            className="inline-flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-[#DC2626]"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Popover Slider Blur di dalam kartu */}
      {isBlurOpen && !isRenaming && (
        <div
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              onCloseBlur();
            }
          }}
          className="absolute inset-x-3 top-14 z-30 rounded-lg bg-[#0D0D10]/88 p-3 text-white backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor={`wp-blur-${wp.id}`}
              className="flex items-center gap-1.5 text-xs font-semibold text-white"
            >
              <Droplet size={13} aria-hidden="true" />
              <span>Intensitas Blur</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#93C5FD]">
                {effectiveBlur}px
              </span>
              {effectiveBlur > 0 && (
                <button
                  type="button"
                  onClick={() => onBlurCommit(0)}
                  className="h-6 min-h-0 min-w-0 cursor-pointer border-0 bg-transparent px-1 text-[11px] font-medium text-white/75 transition-colors hover:text-white"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={onCloseBlur}
                aria-label="Tutup pengaturan blur"
                className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-white/75 transition-colors hover:text-white"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            id={`wp-blur-${wp.id}`}
            type="range"
            min={0}
            max={20}
            step={1}
            value={effectiveBlur}
            onChange={(e) => onBlurPreview(parseInt(e.target.value, 10))}
            onPointerUp={(e) => onBlurCommit(parseInt((e.target as HTMLInputElement).value, 10))}
            onKeyUp={(e) => {
              if (
                e.key === 'ArrowLeft' ||
                e.key === 'ArrowRight' ||
                e.key === 'ArrowUp' ||
                e.key === 'ArrowDown' ||
                e.key === 'Home' ||
                e.key === 'End'
              ) {
                onBlurCommit(parseInt((e.target as HTMLInputElement).value, 10));
              }
            }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/25 accent-[#1E45FB]"
          />
        </div>
      )}

      {/* Overlay & Info Bawah */}
      <div
        className={`absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/70 via-black/10 to-transparent p-4 transition-opacity ${
          isActive || isRenaming || isBlurOpen
            ? 'opacity-100'
            : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
        }`}
      >
        {isRenaming ? (
          <div className="flex w-full flex-col gap-2" onClick={(e) => e.stopPropagation()}>
            <input
              ref={renameInputRef}
              type="text"
              value={renameDraft}
              aria-label="Nama wallpaper"
              maxLength={200}
              onChange={(e) => onRenameDraftChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onCommitRename();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onCancelRename();
                }
              }}
              placeholder="Nama wallpaper"
              className="w-full rounded-md border border-white/25 bg-black/50 px-3 py-1.5 text-xs font-medium text-white placeholder-white/50 backdrop-blur-md focus:border-white focus:outline-none"
            />
            {isVideo && (
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-mono text-[10px] text-white/80">
                  Mulai detik (0–250):
                </span>
                <input
                  type="number"
                  min="0"
                  max="250"
                  value={startTimeDraft}
                  aria-label="Waktu mulai preview dalam detik"
                  onChange={(e) => onStartTimeDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onCommitRename();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      onCancelRename();
                    }
                  }}
                  placeholder="14"
                  className="w-20 rounded-md border border-white/25 bg-black/50 px-2 py-1 text-xs font-medium text-white placeholder-white/50 backdrop-blur-md [appearance:textfield] focus:border-white focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </div>
            )}
            <div className="mt-1 flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancelRename}
                className="h-7 min-h-0 min-w-0 cursor-pointer rounded bg-white/15 px-2.5 text-[11px] font-medium text-white hover:bg-white/25"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onCommitRename}
                className="h-7 min-h-0 min-w-0 cursor-pointer rounded bg-[#1E45FB] px-2.5 text-[11px] font-semibold text-white hover:bg-[#1638D6]"
              >
                Simpan
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="truncate text-sm font-semibold text-white drop-shadow-sm">
              {wp.name || 'Wallpaper'}
            </p>
            <span className="mt-0.5 text-[11px] text-white/80">
              {isActive ? 'Sedang diterapkan' : 'Klik kartu untuk menerapkan'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
