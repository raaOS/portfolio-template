'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, RotateCw } from 'lucide-react';
import type { Project } from '@/types/projects';
import type {
  CanvasArrowItem,
  CanvasCardDoc,
  CanvasNoteItem,
  CanvasPhotoItem,
  CanvasZoneItem,
  InfiniteCanvasDoc,
} from '@/lib/infinite-canvas/types';
import {
  resolveEffectiveAttachments,
  attachmentSide,
} from '@/lib/infinite-canvas/attachments';
import {
  clampNumber,
  getCanvasSurfaceConfig,
  getCanvasWorldBounds,
  normalizeAngle,
  type CanvasCenterpieceData,
  type CanvasSurfaceConfig,
} from '@/lib/infinite-canvas/layout';
import { CanvasCenterpiece } from '@/components/templates/infinite-canvas/components/CanvasCenterpiece';
import {
  CanvasArrowsLayer,
  CanvasNoteView,
  CanvasPhotoView,
  CanvasZoneView,
} from '@/components/templates/infinite-canvas/components/CanvasDecorItems';
import { EditorCard } from './EditorCard';

export type CanvasSelection =
  | { kind: 'card'; id: string }
  | { kind: 'note'; id: string }
  | { kind: 'zone'; id: string }
  | { kind: 'photo'; id: string }
  | { kind: 'arrow'; id: string }
  | null;

interface EditorStageProps {
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  projectsLoading?: boolean;
  centerpiece?: CanvasCenterpieceData;
  selection: CanvasSelection;
  zoom: number;
  readOnly?: boolean;
  onSelect: (selection: CanvasSelection) => void;
  onChangeZoom?: (nextZoom: number) => void;
  onDragStart?: () => void;
  onChangeCard?: (projectId: string, patch: Partial<CanvasCardDoc>, commit: boolean) => void;
  onChangeNote?: (noteId: string, patch: Partial<CanvasNoteItem>, commit: boolean) => void;
  onChangeZone?: (zoneId: string, patch: Partial<CanvasZoneItem>, commit: boolean) => void;
  onChangePhoto?: (photoId: string, patch: Partial<CanvasPhotoItem>, commit: boolean) => void;
  onChangeArrow?: (arrowId: string, patch: Partial<CanvasArrowItem>, commit: boolean) => void;
}

function surfaceGridBackground(
  gridStyle: InfiniteCanvasDoc['gridStyle'],
  surface: CanvasSurfaceConfig
): React.CSSProperties {
  if (gridStyle === 'blank') {
    return { backgroundColor: surface.bg, backgroundImage: 'none' };
  }
  if (gridStyle === 'grid') {
    return {
      backgroundColor: surface.bg,
      backgroundImage: `linear-gradient(to right, ${surface.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${surface.gridColor} 1px, transparent 1px)`,
      backgroundSize: '32px 32px',
    };
  }
  return {
    backgroundColor: surface.bg,
    backgroundImage: `radial-gradient(${surface.dotColor} 1.25px, transparent 1.25px)`,
    backgroundSize: '24px 24px',
  };
}

function DraggableDecor({
  x,
  y,
  rotate = 0,
  zoom,
  selected,
  readOnly,
  ariaLabel,
  allowRotate = true,
  onSelect,
  onDragStart,
  onChange,
  children,
}: {
  x: number;
  y: number;
  rotate?: number;
  zoom: number;
  selected: boolean;
  readOnly: boolean;
  ariaLabel: string;
  allowRotate?: boolean;
  onSelect: () => void;
  onDragStart?: () => void;
  onChange: (patch: { x?: number; y?: number; rotate?: number }, commit: boolean) => void;
  children: React.ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (event: React.PointerEvent) => {
    if (readOnly || event.button !== 0) return;
    event.stopPropagation();
    const startX = x;
    const startY = y;
    const clientX = event.clientX;
    const clientY = event.clientY;
    let moved = false;

    setDragging(true);
    onDragStart?.();

    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - clientX;
      const dy = moveEvent.clientY - clientY;
      if (!moved && Math.hypot(dx, dy) > 4) moved = true;
      if (!moved) return;
      onChange(
        {
          x: Math.round(startX + dx / (zoom || 1)),
          y: Math.round(startY + dy / (zoom || 1)),
        },
        false
      );
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setDragging(false);
      if (moved) onChange({}, true);
      else onSelect();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleRotateDown = (event: React.PointerEvent) => {
    if (readOnly) return;
    event.stopPropagation();
    event.preventDefault();
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const startAngle = (Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180) / Math.PI;
    const startRotate = rotate;
    onDragStart?.();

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
      onChange({}, true);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div
      ref={frameRef}
      role={readOnly ? undefined : 'button'}
      tabIndex={readOnly ? undefined : 0}
      aria-label={readOnly ? undefined : ariaLabel}
      onPointerDown={handlePointerDown}
      onKeyDown={(event) => {
        if (!readOnly && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect();
        }
      }}
      style={{
        left: `calc(50% + ${x}px)`,
        top: `calc(50% + ${y}px)`,
        transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
        zIndex: selected ? 60 : 25,
      }}
      className={`absolute ${readOnly ? '' : dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
    >
      {children}
      {selected && !readOnly && allowRotate ? (
        <button
          type="button"
          aria-label={`Putar ${ariaLabel}`}
          title="Tarik untuk memutar · Shift = 15°"
          onPointerDown={handleRotateDown}
          className="absolute -left-2.5 -top-2.5 z-40 flex h-6 min-h-0 w-6 min-w-0 cursor-grab items-center justify-center rounded-full border border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]"
        >
          <RotateCw className="h-3 w-3" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function EditorStage({
  doc,
  projects,
  projectsLoading = false,
  centerpiece,
  selection,
  zoom,
  readOnly = false,
  onSelect,
  onChangeZoom,
  onDragStart,
  onChangeCard,
  onChangeNote,
  onChangeZone,
  onChangePhoto,
  onChangeArrow,
}: EditorStageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);

  const bounds = useMemo(() => getCanvasWorldBounds(doc.boardSize), [doc.boardSize]);
  const worldWidth = bounds.maxX - bounds.minX;
  const worldHeight = bounds.maxY - bounds.minY;
  const surface = useMemo(() => getCanvasSurfaceConfig(doc.surface), [doc.surface]);
  const attachments = useMemo(() => resolveEffectiveAttachments(doc.cards), [doc.cards]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || readOnly || !onChangeZoom) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.05 : -0.05;
      onChangeZoom(Math.round(clampNumber(zoom + delta, 0.2, 1.2) * 100) / 100);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onChangeZoom, readOnly, zoom]);

  const startStagePan = (event: React.PointerEvent) => {
    if (readOnly || event.button !== 0) return;
    const startPanX = pan.x;
    const startPanY = pan.y;
    const clientX = event.clientX;
    const clientY = event.clientY;
    let moved = false;

    setPanning(true);

    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - clientX;
      const dy = moveEvent.clientY - clientY;
      if (!moved && Math.hypot(dx, dy) > 4) moved = true;
      if (!moved) return;
      setPan({ x: Math.round(startPanX + dx), y: Math.round(startPanY + dy) });
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setPanning(false);
      if (!moved) onSelect(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const startArrowHandleDrag = (
    event: React.PointerEvent,
    arrow: CanvasArrowItem,
    endpoint: 'from' | 'to'
  ) => {
    if (readOnly || event.button !== 0) return;
    event.stopPropagation();
    const startX = endpoint === 'from' ? arrow.fromX : arrow.toX;
    const startY = endpoint === 'from' ? arrow.fromY : arrow.toY;
    const clientX = event.clientX;
    const clientY = event.clientY;
    onDragStart?.();

    const handleMove = (moveEvent: PointerEvent) => {
      const nextX = Math.round(startX + (moveEvent.clientX - clientX) / (zoom || 1));
      const nextY = Math.round(startY + (moveEvent.clientY - clientY) / (zoom || 1));
      onChangeArrow?.(
        arrow.id,
        endpoint === 'from' ? { fromX: nextX, fromY: nextY } : { toX: nextX, toY: nextY },
        false
      );
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      onChangeArrow?.(arrow.id, {}, true);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const selectedArrow =
    selection?.kind === 'arrow'
      ? (doc.arrows ?? []).find((a) => a.id === selection.id) ?? null
      : null;

  return (
    <div
      ref={viewportRef}
      className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#ededeb] select-none ${
        readOnly ? '' : panning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      onPointerDown={startStagePan}
    >
      <div
        className={`relative shrink-0 border border-black/15 ${readOnly ? 'pointer-events-none' : ''}`}
        style={{
          width: worldWidth,
          height: worldHeight,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          ...surfaceGridBackground(doc.gridStyle, surface),
        }}
      >
        {/* Label dimensi papan di pojok kiri atas */}
        {!readOnly ? (
          <div
            className="pointer-events-none absolute left-6 top-6 rounded border border-[#0D0D10]/20 bg-white/90 px-2.5 py-1 font-mono text-[12px] font-semibold text-[#0D0D10]"
          >
            {worldWidth} × {worldHeight} px · {surface.name}
          </div>
        ) : null}

        {/* Lapisan Label Zona (di bawah kartu & catatan) */}
        {(doc.zones ?? []).map((zone) => (
          <DraggableDecor
            key={zone.id}
            x={zone.x}
            y={zone.y}
            rotate={zone.rotate ?? 0}
            zoom={zoom}
            selected={!readOnly && selection?.kind === 'zone' && selection.id === zone.id}
            readOnly={readOnly}
            ariaLabel={`Zona ${zone.title}`}
            onSelect={() => onSelect({ kind: 'zone', id: zone.id })}
            onDragStart={onDragStart}
            onChange={(patch, commit) => onChangeZone?.(zone.id, patch, commit)}
          >
            <CanvasZoneView
              zone={zone}
              surface={surface}
              selected={!readOnly && selection?.kind === 'zone' && selection.id === zone.id}
            />
          </DraggableDecor>
        ))}

        {/* Centerpiece Identitas */}
        {centerpiece ? (
          <CanvasCenterpiece {...centerpiece} interactive={false} />
        ) : (
          <div className="pointer-events-none absolute left-1/2 top-1/2 w-[360px] -translate-x-1/2 -translate-y-1/2 rounded border border-dashed border-neutral-400/50 p-4 text-center text-[11px] text-neutral-400">
            Centerpiece (identitas)
          </div>
        )}

        {/* Kartu Karya */}
        {doc.cards.map((card) => {
          const project = projects[card.projectId];
          const isSelected = !readOnly && selection?.kind === 'card' && selection.id === card.projectId;
          if (!project) {
            if (projectsLoading || readOnly) return null;
            return (
              <button
                key={card.projectId}
                type="button"
                data-canvas-orphan-card={card.projectId}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect({ kind: 'card', id: card.projectId });
                }}
                style={{
                  left: `calc(50% + ${card.x}px)`,
                  top: `calc(50% + ${card.y}px)`,
                  transform: `translate(-50%, -50%) rotate(${card.rotate}deg)`,
                  width: 196,
                }}
                className={`absolute flex h-28 flex-col items-center justify-center gap-1 rounded border-2 border-dashed px-3 text-center text-[11px] font-medium ${
                  isSelected
                    ? 'z-50 border-amber-700 bg-amber-100 text-amber-950 ring-2 ring-amber-600'
                    : 'border-amber-400 bg-amber-50/90 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <span className="font-semibold">Karya terhapus (Yatim)</span>
                <span className="max-w-full truncate font-mono text-[10px] text-amber-700">
                  {card.projectId}
                </span>
              </button>
            );
          }

          return (
            <EditorCard
              key={card.projectId}
              project={project}
              card={card}
              zoom={zoom}
              selected={isSelected}
              attachment={attachments[card.projectId] ?? 'none'}
              attachmentSide={attachmentSide(card.projectId)}
              onSelect={() => onSelect({ kind: 'card', id: card.projectId })}
              onDragStart={() => onDragStart?.()}
              onChange={(patch, commit) => onChangeCard?.(card.projectId, patch, commit)}
            />
          );
        })}

        {/* Foto Lepas Polaroid */}
        {(doc.photos ?? []).map((photo) => (
          <DraggableDecor
            key={photo.id}
            x={photo.x}
            y={photo.y}
            rotate={photo.rotate}
            zoom={zoom}
            selected={!readOnly && selection?.kind === 'photo' && selection.id === photo.id}
            readOnly={readOnly}
            ariaLabel={`Foto ${photo.caption || photo.id}`}
            onSelect={() => onSelect({ kind: 'photo', id: photo.id })}
            onDragStart={onDragStart}
            onChange={(patch, commit) => onChangePhoto?.(photo.id, patch, commit)}
          >
            <CanvasPhotoView
              photo={photo}
              selected={!readOnly && selection?.kind === 'photo' && selection.id === photo.id}
            />
          </DraggableDecor>
        ))}

        {/* Sticky Notes */}
        {(doc.notes ?? []).map((note) => (
          <DraggableDecor
            key={note.id}
            x={note.x}
            y={note.y}
            rotate={note.rotate}
            zoom={zoom}
            selected={!readOnly && selection?.kind === 'note' && selection.id === note.id}
            readOnly={readOnly}
            ariaLabel={`Catatan ${note.text.slice(0, 20) || note.id}`}
            onSelect={() => onSelect({ kind: 'note', id: note.id })}
            onDragStart={onDragStart}
            onChange={(patch, commit) => onChangeNote?.(note.id, patch, commit)}
          >
            <CanvasNoteView
              note={note}
              selected={!readOnly && selection?.kind === 'note' && selection.id === note.id}
            />
          </DraggableDecor>
        ))}

        {/* Lapisan Panah Petunjuk */}
        <CanvasArrowsLayer
          arrows={doc.arrows ?? []}
          surface={surface}
          selectedArrowId={!readOnly && selection?.kind === 'arrow' ? selection.id : null}
          worldWidth={worldWidth}
          worldHeight={worldHeight}
          onSelectArrow={
            readOnly ? undefined : (arrowId) => onSelect({ kind: 'arrow', id: arrowId })
          }
        />

        {/* Gagang tarik pangkal & ujung untuk Panah yang sedang dipilih */}
        {selectedArrow && !readOnly ? (
          <>
            <button
              type="button"
              aria-label="Tarik pangkal panah"
              onPointerDown={(e) => startArrowHandleDrag(e, selectedArrow, 'from')}
              style={{
                left: `calc(50% + ${selectedArrow.fromX}px)`,
                top: `calc(50% + ${selectedArrow.fromY}px)`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-[70] h-4 min-h-0 w-4 min-w-0 cursor-move rounded-full border-2 border-[#0D0D10] bg-white"
            />
            <button
              type="button"
              aria-label="Tarik ujung panah"
              onPointerDown={(e) => startArrowHandleDrag(e, selectedArrow, 'to')}
              style={{
                left: `calc(50% + ${selectedArrow.toX}px)`,
                top: `calc(50% + ${selectedArrow.toY}px)`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-[70] h-4 min-h-0 w-4 min-w-0 cursor-move rounded-full border-2 border-[#0D0D10] bg-[#CDF22B]"
            />
          </>
        ) : null}
      </div>

      {/* Tombol cepat kembali ke tengah saat kanvas digeser */}
      {!readOnly && (pan.x !== 0 || pan.y !== 0) ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setPan({ x: 0, y: 0 })}
          className="absolute bottom-4 right-4 z-30 inline-flex h-8 min-h-0 items-center gap-1.5 rounded-full border border-[#0D0D10] bg-white px-3 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#CDF22B]"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Pusatkan Kamera
        </button>
      ) : null}

      {!readOnly ? (
        <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-md border border-black/10 bg-white/90 px-2.5 py-1 text-[10.5px] font-medium text-[#64646E]">
          Tarik area kosong untuk geser kanvas · Scroll untuk zoom
        </div>
      ) : null}
    </div>
  );
}

export default EditorStage;
