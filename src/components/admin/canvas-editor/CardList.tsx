'use client';

import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';
import { CANVAS_DOC_MAX_CARDS } from '@/lib/infinite-canvas/types';

interface CardListProps {
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  projectsLoading?: boolean;
  selectedProjectId: string | null;
  onSelect: (projectId: string) => void;
  onAdd: () => void;
  onCleanupOrphans?: () => void;
}

function thumbOf(cover?: string) {
  if (!cover) return null;
  return cover.endsWith('.mp4') ? cover.replace('.mp4', '.jpg') : cover;
}

export function CardList({
  doc,
  projects,
  projectsLoading = false,
  selectedProjectId,
  onSelect,
  onAdd,
  onCleanupOrphans,
}: CardListProps) {
  const orphanCards = projectsLoading
    ? []
    : doc.cards.filter((card) => !projects[card.projectId]);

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

      {orphanCards.length > 0 && (
        <div className="border-b border-amber-200 bg-amber-50 px-3 py-2">
          <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            {orphanCards.length} kartu yatim
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-amber-800">
            Project sudah dihapus. Hapus agar tidak memblokir Publish.
          </p>
          {onCleanupOrphans && (
            <button
              type="button"
              onClick={onCleanupOrphans}
              className="mt-1.5 inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2 py-1 text-[10px] font-medium text-amber-900 hover:bg-amber-100"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Bersihkan kartu yatim
            </button>
          )}
        </div>
      )}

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
                const selected = selectedProjectId === card.projectId;
                if (!project) {
                  if (projectsLoading) return null;
                  return (
                    <li key={card.projectId}>
                      <button
                        type="button"
                        onClick={() => onSelect(card.projectId)}
                        className={`flex w-full items-center gap-2 rounded-md border px-1.5 py-1.5 text-left ${
                          selected
                            ? 'border-amber-700 bg-amber-700 text-white'
                            : 'border-amber-200 bg-amber-50/70 text-amber-950 hover:bg-amber-100/70'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded ${
                            selected ? 'bg-amber-800 text-amber-100' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-semibold">
                            Karya terhapus
                          </span>
                          <span
                            className={`block truncate font-mono text-[9px] ${
                              selected ? 'text-amber-100' : 'text-amber-700'
                            }`}
                          >
                            yatim · {card.projectId}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                }

                const thumb = thumbOf(project.cover);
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
