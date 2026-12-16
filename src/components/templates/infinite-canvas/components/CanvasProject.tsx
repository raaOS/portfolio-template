'use client';

import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { CardAttachmentStyle } from '@/types/about';
import type { CardAttachmentSide } from '@/lib/infinite-canvas/attachments';
import type { CanvasItemSize } from '@/lib/infinite-canvas/types';
import { resolveCardDesktopWidthPx } from '@/lib/infinite-canvas/layout';
import { CardAttachment } from './CardAttachment';

interface CanvasProjectProps {
  project: Project;
  style?: React.CSSProperties;
  onSelect?: (project: Project) => void;
  hasDragged?: boolean;
  eager?: boolean;
  attachment?: CardAttachmentStyle;
  attachmentSide?: CardAttachmentSide;
  size?: CanvasItemSize;
}

function getThumbnailUrl(cover: string): string {
  if (cover.endsWith('.mp4')) {
    return cover.replace('.mp4', '.jpg');
  }
  return cover;
}

/**
 * CanvasProject — kartu karya bergaya bingkai foto di kanvas.
 * Tampilan saja: semua pengaturan ada di builder admin; klik membuka detail.
 */
export function CanvasProject({
  project,
  style,
  onSelect,
  hasDragged,
  eager = false,
  attachment = 'none',
  attachmentSide = 'left',
  size = 'md',
}: CanvasProjectProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const thumbnailUrl = project.cover ? getThumbnailUrl(project.cover) : null;
  const isVideo =
    project.cover?.endsWith('.mp4') ||
    project.cover?.endsWith('.webm') ||
    Boolean(project.autoplay);

  const [videoActive, setVideoActive] = useState(false);
  useEffect(() => {
    if (!isVideo || !eager) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const start = () => {
      if (!cancelled) setVideoActive(true);
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(start, { timeout: 3000 });
    } else {
      timer = setTimeout(start, 1500);
    }
    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [isVideo, eager]);

  const [aspectRatio, setAspectRatio] = useState<string>(() => {
    if (
      project.coverWidth &&
      project.coverHeight &&
      project.coverWidth > 0 &&
      project.coverHeight > 0
    ) {
      return `${project.coverWidth} / ${project.coverHeight}`;
    }
    return '4 / 5';
  });

  const ratioVal = (() => {
    const parts = aspectRatio.split('/');
    if (parts.length === 2) {
      const w = parseFloat(parts[0]);
      const h = parseFloat(parts[1]);
      if (w > 0 && h > 0) return w / h;
    }
    return 0.8;
  })();

  const desktopWidthPx = resolveCardDesktopWidthPx(aspectRatio, size);
  const customWidthStyle =
    size && size !== 'md' ? { width: `${desktopWidthPx}px` } : undefined;

  const handleImageLoad = (img: HTMLImageElement) => {
    if (img.naturalWidth && img.naturalHeight) {
      setAspectRatio(`${img.naturalWidth} / ${img.naturalHeight}`);
    }
    setIsLoaded(true);
  };

  const handleImageError = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (project.cover && img.dataset.fallback !== 'true' && img.src !== project.cover) {
      img.dataset.fallback = 'true';
      img.src = project.cover;
      return;
    }
    setHasError(true);
  };

  const handleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (hasDragged) return;
    onSelect?.(project);
  };

  return (
    <div
      data-testid={`canvas-project-${project.id}`}
      role="button"
      tabIndex={0}
      aria-label={project.title}
      title={project.title}
      className="absolute group select-none cursor-pointer transition-[z-index] duration-200 hover:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f8f9fa] dark:focus-visible:ring-white dark:focus-visible:ring-offset-[#0c0d0e]"
      style={style}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect?.(project);
        }
      }}
      onPointerEnter={() => {
        if (isVideo) setVideoActive(true);
      }}
    >
      <div
        data-testid={`canvas-project-frame-${project.id}`}
        style={customWidthStyle}
        className={`relative ${
          customWidthStyle
            ? 'max-w-[82vw]'
            : ratioVal < 0.65
              ? 'w-48 sm:w-52 md:w-56'
              : ratioVal <= 1.0
                ? 'w-56 sm:w-64 md:w-72'
                : 'w-64 sm:w-72 md:w-80'
        } bg-white p-2.5 pb-3 border border-black/[0.07] dark:border-white/10 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.45)] transition-[box-shadow,border-color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_44px_-20px_rgba(0,0,0,0.5)]`}
      >
        <div
          className="relative w-full overflow-hidden bg-neutral-200 dark:bg-neutral-800"
          style={{ aspectRatio }}
        >
          {!isLoaded && !hasError && (
            <div
              className="absolute inset-0 bg-neutral-200/80 dark:bg-neutral-800"
              aria-hidden="true"
            />
          )}

          {hasError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-neutral-200 px-3 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
              <ImageOff className="h-5 w-5" aria-hidden="true" />
              <span className="text-center text-[10px] leading-tight">Media tidak tersedia</span>
            </div>
          ) : isVideo && project.cover ? (
            videoActive ? (
              <video
                src={project.cover}
                poster={thumbnailUrl || undefined}
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                onLoadedMetadata={(event) => {
                  const video = event.currentTarget;
                  if (video.videoWidth && video.videoHeight) {
                    setAspectRatio(`${video.videoWidth} / ${video.videoHeight}`);
                  }
                }}
                className="relative h-full w-full object-cover transition-transform duration-500"
              />
            ) : (
              <img
                src={thumbnailUrl || project.cover}
                alt={project.title}
                className="relative h-full w-full object-cover transition-transform duration-500"
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : 'auto'}
                decoding={eager ? 'sync' : 'async'}
                onLoad={(event) => handleImageLoad(event.currentTarget)}
                onError={handleImageError}
              />
            )
          ) : thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={project.title}
              className="relative h-full w-full object-cover transition-transform duration-500"
              loading={eager ? 'eager' : 'lazy'}
              fetchPriority={eager ? 'high' : 'auto'}
              decoding={eager ? 'sync' : 'async'}
              onLoad={(event) => handleImageLoad(event.currentTarget)}
              onError={handleImageError}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-neutral-400">
              <span className="sr-only">{project.title}</span>
            </div>
          )}
        </div>

        <CardAttachment variant={attachment} side={attachmentSide} />

        <div className="mt-2.5 flex items-end justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold leading-tight text-neutral-800">
              {project.title}
            </p>
            {project.type && (
              <p className="truncate font-mono text-[10px] leading-tight text-neutral-500">
                {project.type}
              </p>
            )}
          </div>
          {project.year ? (
            <span className="font-mono text-[10px] leading-tight text-neutral-500">
              {project.year}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
