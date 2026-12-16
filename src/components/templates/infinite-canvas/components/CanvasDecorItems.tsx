'use client';

import type {
  CanvasArrowItem,
  CanvasItemSize,
  CanvasNoteItem,
  CanvasNoteTone,
  CanvasPhotoItem,
  CanvasZoneItem,
} from '@/lib/infinite-canvas/types';
import type { CanvasSurfaceConfig } from '@/lib/infinite-canvas/layout';
import { CardAttachment } from './CardAttachment';
import { Image as ImageIcon } from 'lucide-react';

const NOTE_TONE_CLASSES: Record<CanvasNoteTone, string> = {
  yellow: 'border-[#0D0D10]/30 bg-[#FEF3B7] text-[#1C1917]',
  white: 'border-[#0D0D10] bg-white text-[#0D0D10]',
  dark: 'border-[#0D0D10] bg-[#0D0D10] text-[#F5F5F3]',
  lime: 'border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]',
};

const ZONE_TITLE_SIZE: Record<CanvasItemSize, string> = {
  sm: 'text-[22px]',
  md: 'text-[34px]',
  lg: 'text-[48px]',
};

const PHOTO_WIDTH_PX: Record<CanvasItemSize, number> = {
  sm: 172,
  md: 224,
  lg: 288,
};

export function CanvasNoteView({
  note,
  selected = false,
}: {
  note: CanvasNoteItem;
  selected?: boolean;
}) {
  const width = note.width ?? 220;
  return (
    <div
      data-canvas-note={note.id}
      style={{ width }}
      className={`relative rounded-[4px] border-[1.5px] p-4 ${NOTE_TONE_CLASSES[note.tone]} ${
        selected ? 'ring-2 ring-[#1E45FB] ring-offset-2' : ''
      }`}
    >
      {note.attachment && note.attachment !== 'none' ? (
        <CardAttachment variant={note.attachment} side="left" />
      ) : null}
      <p className="whitespace-pre-wrap break-words text-[13px] font-medium leading-relaxed">
        {note.text || 'Tulis catatan singkat di sini...'}
      </p>
    </div>
  );
}

export function CanvasZoneView({
  zone,
  surface,
  selected = false,
}: {
  zone: CanvasZoneItem;
  surface: CanvasSurfaceConfig;
  selected?: boolean;
}) {
  const size = zone.size ?? 'md';
  return (
    <div
      data-canvas-zone={zone.id}
      className={`select-none whitespace-nowrap rounded-md px-2 py-1 ${
        selected ? 'outline-2 outline-dashed outline-[#1E45FB]' : ''
      }`}
      style={{ color: surface.ink }}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`font-black uppercase leading-none tracking-[0.06em] ${ZONE_TITLE_SIZE[size]}`}
        >
          {zone.title || 'ZONA KARYA'}
        </span>
      </div>
      {zone.subtitle ? (
        <p
          className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em]"
          style={{ color: surface.mutedInk }}
        >
          {zone.subtitle}
        </p>
      ) : null}
    </div>
  );
}

export function CanvasPhotoView({
  photo,
  selected = false,
}: {
  photo: CanvasPhotoItem;
  selected?: boolean;
}) {
  const width = PHOTO_WIDTH_PX[photo.size ?? 'md'];
  return (
    <div
      data-canvas-photo={photo.id}
      style={{ width }}
      className={`relative border-[1.5px] border-[#0D0D10]/20 bg-white p-2 pb-3 ${
        selected ? 'ring-2 ring-[#1E45FB] ring-offset-2' : ''
      }`}
    >
      {photo.attachment && photo.attachment !== 'none' ? (
        <CardAttachment variant={photo.attachment} side="right" />
      ) : null}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F1EE]">
        {photo.mediaUrl ? (
          <img
            src={photo.mediaUrl}
            alt={photo.caption || 'Foto Polaroid kanvas'}
            draggable={false}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#64646E]">
            <ImageIcon className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-[10px] uppercase">Pilih Foto</span>
          </div>
        )}
      </div>
      {photo.caption ? (
        <p className="mt-2 truncate px-0.5 font-mono text-[10.5px] text-[#2E2E35]">
          {photo.caption}
        </p>
      ) : null}
    </div>
  );
}

export function computeArrowGeometry(arrow: CanvasArrowItem) {
  const dx = arrow.toX - arrow.fromX;
  const dy = arrow.toY - arrow.fromY;
  const dist = Math.hypot(dx, dy) || 1;
  const midX = (arrow.fromX + arrow.toX) / 2;
  const midY = (arrow.fromY + arrow.toY) / 2;

  const bend = arrow.curved === false ? 0 : Math.min(90, dist * 0.2);
  const nx = -dy / dist;
  const ny = dx / dist;
  const ctrlX = midX + nx * bend;
  const ctrlY = midY + ny * bend;

  // Titik tengah kurva quadratic bezier pada t = 0.5
  const labelX = 0.25 * arrow.fromX + 0.5 * ctrlX + 0.25 * arrow.toX;
  const labelY = 0.25 * arrow.fromY + 0.5 * ctrlY + 0.25 * arrow.toY;

  return {
    path: `M ${arrow.fromX} ${arrow.fromY} Q ${ctrlX} ${ctrlY} ${arrow.toX} ${arrow.toY}`,
    labelX,
    labelY,
  };
}

export function CanvasArrowsLayer({
  arrows,
  surface,
  selectedArrowId,
  worldWidth,
  worldHeight,
  onSelectArrow,
}: {
  arrows: CanvasArrowItem[];
  surface: CanvasSurfaceConfig;
  selectedArrowId?: string | null;
  worldWidth: number;
  worldHeight: number;
  onSelectArrow?: (arrowId: string) => void;
}) {
  if (arrows.length === 0) return null;

  const halfW = worldWidth / 2;
  const halfH = worldHeight / 2;

  return (
    <svg
      aria-hidden={!onSelectArrow}
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      viewBox={`${-halfW} ${-halfH} ${worldWidth} ${worldHeight}`}
    >
      <defs>
        <marker
          id="canvas-arrow-head"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke={surface.ink} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
        <marker
          id="canvas-arrow-head-selected"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="#1E45FB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {arrows.map((arrow) => {
        const isSelected = selectedArrowId === arrow.id;
        const { path, labelX, labelY } = computeArrowGeometry(arrow);
        return (
          <g key={arrow.id} data-canvas-arrow={arrow.id}>
            {onSelectArrow ? (
              <path
                d={path}
                fill="none"
                stroke="transparent"
                strokeWidth="18"
                className="pointer-events-auto cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectArrow(arrow.id);
                }}
              />
            ) : null}
            <path
              d={path}
              fill="none"
              stroke={isSelected ? '#1E45FB' : surface.ink}
              strokeWidth={isSelected ? 2.5 : 1.75}
              strokeDasharray={arrow.curved === false ? undefined : '6 5'}
              strokeLinecap="round"
              markerEnd={isSelected ? 'url(#canvas-arrow-head-selected)' : 'url(#canvas-arrow-head)'}
            />
            {arrow.label ? (
              <g transform={`translate(${labelX}, ${labelY})`}>
                <rect
                  x={-Math.max(36, arrow.label.length * 3.6 + 10)}
                  y={-11}
                  width={Math.max(72, arrow.label.length * 7.2 + 20)}
                  height={22}
                  rx={4}
                  fill={surface.isDark ? '#18181B' : '#FFFFFF'}
                  stroke={isSelected ? '#1E45FB' : surface.ink}
                  strokeWidth={1.2}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={surface.ink}
                  fontSize={11}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontWeight={600}
                >
                  {arrow.label}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
