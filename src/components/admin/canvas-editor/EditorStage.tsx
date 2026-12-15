'use client';

import { useMemo } from 'react';
import type { Project } from '@/types/projects';
import type { CanvasCardDoc, InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';
import {
  resolveEffectiveAttachments,
  attachmentSide,
} from '@/lib/infinite-canvas/attachments';
import { CANVAS_WORLD_BOUNDS, type CanvasCenterpieceData } from '@/lib/infinite-canvas/layout';
import { CanvasCenterpiece } from '@/components/templates/infinite-canvas/components/CanvasCenterpiece';
import { EditorCard } from './EditorCard';

const WORLD_WIDTH = CANVAS_WORLD_BOUNDS.maxX - CANVAS_WORLD_BOUNDS.minX;
const WORLD_HEIGHT = CANVAS_WORLD_BOUNDS.maxY - CANVAS_WORLD_BOUNDS.minY;

interface EditorStageProps {
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  projectsLoading?: boolean;
  centerpiece?: CanvasCenterpieceData;
  selectedProjectId: string | null;
  zoom: number;
  readOnly?: boolean;
  onSelect: (projectId: string | null) => void;
  onDragStart?: () => void;
  onChangeCard?: (projectId: string, patch: Partial<CanvasCardDoc>, commit: boolean) => void;
}

function gridBackground(gridStyle: InfiniteCanvasDoc['gridStyle']): React.CSSProperties {
  if (gridStyle === 'blank') return { backgroundImage: 'none' };
  if (gridStyle === 'grid') {
    return {
      backgroundImage:
        'linear-gradient(to right, rgba(0,0,0,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.07) 1px, transparent 1px)',
      backgroundSize: '32px 32px',
    };
  }
  return {
    backgroundImage: 'radial-gradient(#d4d4d8 1.15px, transparent 1.15px)',
    backgroundSize: '24px 24px',
  };
}

export function EditorStage({
  doc,
  projects,
  projectsLoading = false,
  centerpiece,
  selectedProjectId,
  zoom,
  readOnly = false,
  onSelect,
  onDragStart,
  onChangeCard,
}: EditorStageProps) {
  const attachments = useMemo(() => resolveEffectiveAttachments(doc.cards), [doc.cards]);

  return (
    <div
      className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#f5f5f4] p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onSelect(null);
      }}
    >
      <div
        className={`relative shrink-0 bg-[#f8f9fa] ${readOnly ? 'pointer-events-none' : ''}`}
        style={{
          width: WORLD_WIDTH,
          height: WORLD_HEIGHT,
          transform: `scale(${zoom})`,
          transformOrigin: 'center center',
          ...gridBackground(doc.gridStyle),
          boxShadow: '0 0 0 1px rgba(0,0,0,0.08)',
        }}
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) onSelect(null);
        }}
      >
        {centerpiece ? (
          <CanvasCenterpiece {...centerpiece} interactive={false} />
        ) : (
          <div className="pointer-events-none absolute left-1/2 top-1/2 w-[360px] -translate-x-1/2 -translate-y-1/2 rounded border border-dashed border-neutral-400/50 p-4 text-center text-[11px] text-neutral-400">
            Centerpiece (identitas)
          </div>
        )}

        {doc.cards.map((card) => {
          const project = projects[card.projectId];
          if (!project) {
            if (projectsLoading || readOnly) return null;
            const isSelected = selectedProjectId === card.projectId;
            return (
              <button
                key={card.projectId}
                type="button"
                data-canvas-orphan-card={card.projectId}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(card.projectId);
                }}
                style={{
                  left: `calc(50% + ${card.x}px)`,
                  top: `calc(50% + ${card.y}px)`,
                  transform: `translate(-50%, -50%) rotate(${card.rotate}deg)`,
                  width: 196,
                }}
                className={`absolute flex h-28 flex-col items-center justify-center gap-1 rounded border-2 border-dashed px-3 text-center text-[11px] font-medium shadow-sm ${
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
              selected={!readOnly && selectedProjectId === card.projectId}
              attachment={attachments[card.projectId] ?? 'none'}
              attachmentSide={attachmentSide(card.projectId)}
              onSelect={() => onSelect(card.projectId)}
              onDragStart={() => onDragStart?.()}
              onChange={(patch, commit) =>
                onChangeCard?.(card.projectId, patch, commit)
              }
            />
          );
        })}
      </div>
    </div>
  );
}

export default EditorStage;
