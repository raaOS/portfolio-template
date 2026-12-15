'use client';

import { useMemo } from 'react';
import type { Project } from '@/types/projects';
import type { CanvasCardDoc, InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';
import {
  resolveEffectiveAttachments,
  attachmentSide,
} from '@/lib/infinite-canvas/attachments';
import { CANVAS_WORLD_BOUNDS } from '@/lib/infinite-canvas/layout';
import { EditorCard } from './EditorCard';

const WORLD_WIDTH = CANVAS_WORLD_BOUNDS.maxX - CANVAS_WORLD_BOUNDS.minX;
const WORLD_HEIGHT = CANVAS_WORLD_BOUNDS.maxY - CANVAS_WORLD_BOUNDS.minY;

interface EditorStageProps {
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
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
      backgroundSize: '40px 40px',
    };
  }
  return {
    backgroundImage: 'radial-gradient(rgba(0,0,0,0.14) 1.1px, transparent 1.1px)',
    backgroundSize: '28px 28px',
  };
}

export function EditorStage({
  doc,
  projects,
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
        className={`relative shrink-0 ${readOnly ? 'pointer-events-none' : ''}`}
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
        {/* Penanda area centerpiece */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 w-[360px] -translate-x-1/2 -translate-y-1/2 rounded border border-dashed border-neutral-400/50 p-4 text-center text-[11px] text-neutral-400">
          Centerpiece (identitas)
        </div>

        {doc.cards.map((card) => {
          const project = projects[card.projectId];
          if (!project) return null;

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
