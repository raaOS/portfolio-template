'use client';

import { Plus } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';
import { CANVAS_DOC_MAX_CARDS } from '@/lib/infinite-canvas/types';

interface CardListProps {
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  selectedProjectId: string | null;
  onSelect: (projectId: string) => void;
  onAdd: () => void;
}

function thumbOf(cover?: string) {
  if (!cover) return null;
  return cover.endsWith('.mp4') ? cover.replace('.mp4', '.jpg') : cover;
}

export function CardList({
  doc,
  projects,
  selectedProjectId,
  onSelect,
  onAdd,
}: CardListProps) {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-neutral-200 bg-white">
      <div className="flex items-center justify-between border-b border-neutral-200 px-3 py-2.5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">Kartu</p>
          <p className="text-xs font-semibold text-neutral-900">
            {doc.cards.length}/{CANVAS_DOC_MAX_CARDS}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={doc.cards.length >= CANVAS_DOC_MAX_CARDS}
          className="flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1.5 text-[11px] font-medium text-neutral-800 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3 w-3" /> Karya
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {doc.cards.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11px] leading-relaxed text-neutral-500">
            Belum ada kartu. Klik “Karya” untuk memilih project.
          </p>
        ) : (
          <ul className="space-y-1">
            {doc.cards
              .slice()
              .reverse()
              .map((card) => {
                const project = projects[card.projectId];
                if (!project) return null;
                const thumb = thumbOf(project.cover);
                const selected = selectedProjectId === card.projectId;
                return (
                  <li key={card.projectId}>
                    <button
                      type="button"
                      onClick={() => onSelect(card.projectId)}
                      className={`flex w-full items-center gap-2 rounded-md border px-1.5 py-1.5 text-left ${
                        selected
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-transparent hover:bg-neutral-50'
                      }`}
                    >
                      <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-neutral-100">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-semibold">
                          {project.title}
                        </span>
                        <span
                          className={`block truncate font-mono text-[9px] ${
                            selected ? 'text-white/60' : 'text-neutral-500'
                          }`}
                        >
                          {project.status === 'draft' ? 'draft' : 'live'} ·{' '}
                          {project.type || project.year}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        )}
      </div>
    </aside>
  );
}

export default CardList;
