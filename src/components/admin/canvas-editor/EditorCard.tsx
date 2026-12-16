'use client';

import { useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { CardAttachmentStyle } from '@/types/about';
import type { CanvasCardDoc } from '@/lib/infinite-canvas/types';
import type { CardAttachmentSide } from '@/lib/infinite-canvas/attachments';
import { normalizeAngle, resolveCardDesktopWidthPx } from '@/lib/infinite-canvas/layout';
import { CardAttachment } from '@/components/templates/infinite-canvas/components/CardAttachment';

interface EditorCardProps {
  project: Project;
  card: CanvasCardDoc;
  selected: boolean;
  zoom: number;
  attachment: CardAttachmentStyle;
  attachmentSide: CardAttachmentSide;
  onSelect: () => void;
  onDragStart: () => void;
  onChange: (patch: Partial<CanvasCardDoc>, commit: boolean) => void;
}

function thumbnailOf(cover?: string) {
  if (!cover) return null;
  return cover.endsWith('.mp4') ? cover.replace('.mp4', '.jpg') : cover;
}

export function EditorCard({
  project,
  card,
  selected,
  zoom,
  attachment,
  attachmentSide,
  onSelect,
  onDragStart,
  onChange,
}: EditorCardProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    clientX: number;
    clientY: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(() =>
    project.coverWidth && project.coverHeight
      ? `${project.coverWidth} / ${project.coverHeight}`
      : '4 / 5'
  );

  const thumbnail = thumbnailOf(project.cover);
  const cardWidth = resolveCardDesktopWidthPx(aspectRatio, card.size);

  const handleMovePointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    dragRef.current = {
      startX: card.x,
      startY: card.y,
      clientX: event.clientX,
      clientY: event.clientY,
      moved: false,
    };
    setDragging(true);
    onDragStart();

    const handleMove = (moveEvent: PointerEvent) => {
      const info = dragRef.current;
      if (!info) return;
      const dx = moveEvent.clientX - info.clientX;
      const dy = moveEvent.clientY - info.clientY;
      if (!info.moved && Math.hypot(dx, dy) > 4) info.moved = true;
      if (!info.moved) return;
      onChange(
        {
          x: Math.round(info.startX + dx / (zoom || 1)),
          y: Math.round(info.startY + dy / (zoom || 1)),
        },
        false
      );
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      const moved = dragRef.current?.moved ?? false;
      dragRef.current = null;
      setDragging(false);
      if (moved) onChange({}, true);
      else onSelect();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleRotatePointerDown = (event: React.PointerEvent) => {
    event.stopPropagation();
    event.preventDefault();
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const startAngle = (Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180) / Math.PI;
    const startRotate = card.rotate;
    setRotating(true);
    onDragStart();

    const handleMove = (moveEvent: PointerEvent) => {
      const angle =
        (Math.atan2(moveEvent.clientY - centerY, moveEvent.clientX - centerX) * 180) / Math.PI;
      const next = startRotate + angle - startAngle;
      onChange(
        { rotate: normalizeAngle(moveEvent.shiftKey ? Math.round(next / 15) * 15 : Math.round(next)) },
        false
      );
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setRotating(false);
      onChange({}, true);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div
      className="absolute"
      style={{
        left: `calc(50% + ${card.x}px)`,
        top: `calc(50% + ${card.y}px)`,
        transform: `translate(-50%, -50%) rotate(${card.rotate}deg)`,
        width: cardWidth,
        zIndex: selected ? 50 : undefined,
      }}
    >
      <div
        ref={frameRef}
        data-canvas-editor-card={project.id}
        role="button"
        tabIndex={0}
        aria-label={`Kartu ${project.title}`}
        onPointerDown={handleMovePointerDown}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelect();
          }
        }}
        className={`relative cursor-grab bg-white p-2.5 pb-3 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.45)] transition-shadow ${
          dragging ? 'cursor-grabbing shadow-[0_20px_50px_-18px_rgba(0,0,0,0.55)]' : ''
        } ${selected ? 'ring-2 ring-neutral-900 ring-offset-2' : 'border border-black/[0.07]'}`}
      >
        <div
          className="relative w-full overflow-hidden bg-neutral-200"
          style={{ aspectRatio }}
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={project.title}
              draggable={false}
              className="h-full w-full object-cover"
              onLoad={(event) => {
                const img = event.currentTarget;
                if (img.naturalWidth && img.naturalHeight) {
                  setAspectRatio(`${img.naturalWidth} / ${img.naturalHeight}`);
                }
              }}
            />
          ) : (
            <div className="flex h-full min-h-40 items-center justify-center px-3 text-center text-[10px] text-neutral-500">
              Media tidak tersedia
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

        <div
          role="slider"
          tabIndex={0}
          aria-label={`Rotasi ${project.title}`}
          aria-valuenow={Math.round(card.rotate)}
          aria-valuemin={-180}
          aria-valuemax={180}
          title="Tarik atau gunakan tombol panah untuk memutar · Shift = 15°"
          onPointerDown={handleRotatePointerDown}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 15 : 1;
            let nextRotate: number | null = null;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
              nextRotate = normalizeAngle(card.rotate - step);
            } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
              nextRotate = normalizeAngle(card.rotate + step);
            } else if (event.key === 'Home') {
              nextRotate = 0;
            }
            if (nextRotate !== null) {
              event.preventDefault();
              event.stopPropagation();
              onChange({ rotate: nextRotate }, true);
            }
          }}
          className={`absolute -left-2 -top-2 z-30 flex h-6 w-6 min-h-0 min-w-0 items-center justify-center rounded-full bg-neutral-900 text-white shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 ${
            rotating ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <RotateCw className="h-3 w-3" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export default EditorCard;
