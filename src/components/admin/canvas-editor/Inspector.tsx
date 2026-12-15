'use client';

import { AlertTriangle, ArrowDown, ArrowUp, ExternalLink, Trash2 } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { CardAttachmentStyle } from '@/types/about';
import type { CanvasCardDoc, InfiniteCanvasDoc, CanvasGridStyle } from '@/lib/infinite-canvas/types';
import { ATTACHMENT_LABELS, attachmentLabel } from '@/lib/infinite-canvas/attachments';
import {
  MAX_DEFAULT_ZOOM,
  MIN_DEFAULT_ZOOM,
} from '@/lib/infinite-canvas/layout';

interface InspectorProps {
  doc: InfiniteCanvasDoc;
  selectedCard: CanvasCardDoc | null;
  selectedProject?: Project;
  projectsLoading?: boolean;
  onUpdateCard: (patch: Partial<CanvasCardDoc>, commit: boolean) => void;
  onUpdateDoc: (patch: Partial<InfiniteCanvasDoc>) => void;
  onRemoveCard: () => void;
  onMoveLayer: (direction: 'up' | 'down') => void;
  onEditProject: () => void;
}

const ATTACHMENT_OPTIONS: Array<CardAttachmentStyle | 'auto'> = [
  'auto',
  'paperclip',
  'tape',
  'pin',
  'none',
];

const GRID_OPTIONS: Array<{ value: CanvasGridStyle; label: string }> = [
  { value: 'dots', label: 'Dots' },
  { value: 'grid', label: 'Grid' },
  { value: 'blank', label: 'Blank' },
];

export function Inspector({
  doc,
  selectedCard,
  selectedProject,
  projectsLoading = false,
  onUpdateCard,
  onUpdateDoc,
  onRemoveCard,
  onMoveLayer,
  onEditProject,
}: InspectorProps) {
  const isOrphanSelected = Boolean(selectedCard && !selectedProject && !projectsLoading);

  return (
    <div className="flex h-full w-[280px] shrink-0 flex-col overflow-y-auto border-l border-neutral-200 bg-white">
      {isOrphanSelected && selectedCard ? (
        <div className="space-y-4 p-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              Kartu yatim
            </p>
            <h3 className="mt-1 text-sm font-semibold text-neutral-900">Karya tidak ditemukan</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
              Project <span className="font-mono">{selectedCard.projectId}</span> sudah dihapus.
              Kartu ini tetap memakai slot 10 kartu dan menghalangi Publish.
            </p>
          </div>
          <button
            type="button"
            onClick={onRemoveCard}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Hapus kartu yatim
          </button>
        </div>
      ) : selectedCard && selectedProject ? (
        <>
          <div className="border-b border-neutral-200 p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
              Kartu terpilih
            </p>
            <h3 className="mt-1 truncate text-sm font-semibold text-neutral-900">
              {selectedProject.title}
            </h3>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {selectedProject.status === 'draft' ? 'Draft project' : 'Published'} ·{' '}
              {selectedProject.type || 'project'}
            </p>
            <button
              type="button"
              onClick={onEditProject}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Edit konten project
            </button>
          </div>

          <div className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] font-medium text-neutral-600">
                X
                <input
                  type="number"
                  value={Math.round(selectedCard.x)}
                  onChange={(event) =>
                    onUpdateCard({ x: Number(event.target.value) || 0 }, true)
                  }
                  className="mt-1 w-full rounded-md border border-neutral-200 px-2 py-1.5 font-mono text-xs text-neutral-900"
                />
              </label>
              <label className="text-[11px] font-medium text-neutral-600">
                Y
                <input
                  type="number"
                  value={Math.round(selectedCard.y)}
                  onChange={(event) =>
                    onUpdateCard({ y: Number(event.target.value) || 0 }, true)
                  }
                  className="mt-1 w-full rounded-md border border-neutral-200 px-2 py-1.5 font-mono text-xs text-neutral-900"
                />
              </label>
            </div>

            <label className="block text-[11px] font-medium text-neutral-600">
              Rotasi ({Math.round(selectedCard.rotate)}°)
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={Math.round(selectedCard.rotate)}
                onChange={(event) =>
                  onUpdateCard({ rotate: Number(event.target.value) }, true)
                }
                className="mt-2 w-full accent-neutral-900"
              />
            </label>

            <div>
              <p className="text-[11px] font-medium text-neutral-600">Tempelan</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {ATTACHMENT_OPTIONS.map((option) => {
                  const active =
                    option === 'auto' ? !selectedCard.attachment : selectedCard.attachment === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() =>
                        onUpdateCard(
                          { attachment: option === 'auto' ? undefined : option },
                          true
                        )
                      }
                      className={`rounded-md border px-2 py-1.5 text-[11px] font-medium ${
                        active
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      {option === 'auto' ? 'Otomatis' : ATTACHMENT_LABELS[option]}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] text-neutral-400">
                Aktif: {attachmentLabel(selectedCard.attachment)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-neutral-600">Urutan layer</p>
              <div className="mt-1.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onMoveLayer('up')}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-neutral-200 px-2 py-1.5 text-[11px] text-neutral-700 hover:bg-neutral-50"
                >
                  <ArrowUp className="h-3 w-3" /> Depan
                </button>
                <button
                  type="button"
                  onClick={() => onMoveLayer('down')}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-neutral-200 px-2 py-1.5 text-[11px] text-neutral-700 hover:bg-neutral-50"
                >
                  <ArrowDown className="h-3 w-3" /> Belakang
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onRemoveCard}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus kartu
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-5 p-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
              Pengaturan canvas
            </p>
            <h3 className="mt-1 text-sm font-semibold text-neutral-900">Tampilan awal</h3>
          </div>

          <label className="block text-[11px] font-medium text-neutral-600">
            Zoom awal pengunjung ({Math.round(doc.initialZoom * 100)}%)
            <input
              type="range"
              min={MIN_DEFAULT_ZOOM * 100}
              max={MAX_DEFAULT_ZOOM * 100}
              step={5}
              value={Math.round(doc.initialZoom * 100)}
              onChange={(event) =>
                onUpdateDoc({ initialZoom: Number(event.target.value) / 100 })
              }
              className="mt-2 w-full accent-neutral-900"
            />
          </label>

          <div>
            <p className="text-[11px] font-medium text-neutral-600">Gaya grid</p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {GRID_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onUpdateDoc({ gridStyle: option.value })}
                  className={`rounded-md border px-2 py-1.5 text-[11px] font-medium ${
                    doc.gridStyle === option.value
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
            <p className="text-[11px] font-semibold text-neutral-800">
              {doc.cards.length} kartu
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
              Pilih kartu untuk mengatur posisi, rotasi, tempelan, dan konten project.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Inspector;
