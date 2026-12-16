'use client';

import {
  AlertTriangle,
  ArrowUpRight,
  Image as ImageIcon,
  Plus,
  StickyNote,
  Trash2,
  Type,
} from 'lucide-react';
import type { Project } from '@/types/projects';
import {
  CANVAS_DOC_MAX_ARROWS,
  CANVAS_DOC_MAX_CARDS,
  CANVAS_DOC_MAX_NOTES,
  CANVAS_DOC_MAX_PHOTOS,
  CANVAS_DOC_MAX_ZONES,
  type InfiniteCanvasDoc,
} from '@/lib/infinite-canvas/types';
import type { CanvasSelection } from './EditorStage';

interface CardListProps {
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  projectsLoading?: boolean;
  selection: CanvasSelection;
  onSelect: (selection: CanvasSelection) => void;
  onAddCard: () => void;
  onAddNote: () => void;
  onAddZone: () => void;
  onAddPhoto: () => void;
  onAddArrow: () => void;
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
  selection,
  onSelect,
  onAddCard,
  onAddNote,
  onAddZone,
  onAddPhoto,
  onAddArrow,
  onCleanupOrphans,
}: CardListProps) {
  const orphanCards = projectsLoading
    ? []
    : doc.cards.filter((card) => !projects[card.projectId]);

  const notes = doc.notes ?? [];
  const zones = doc.zones ?? [];
  const photos = doc.photos ?? [];
  const arrows = doc.arrows ?? [];
  const totalDecor = notes.length + zones.length + photos.length + arrows.length;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-black/10 bg-white">
      {/* Header & Tombol Tambah Elemen */}
      <div className="border-b border-black/10 p-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
              Kartu Karya
            </p>
            <p className="text-xs font-bold text-[#0D0D10]">
              {doc.cards.length}/{CANVAS_DOC_MAX_CARDS}
            </p>
          </div>
          <button
            type="button"
            onClick={onAddCard}
            disabled={doc.cards.length >= CANVAS_DOC_MAX_CARDS}
            className="inline-flex h-7 min-h-0 min-w-0 items-center gap-1 rounded-md border border-[#0D0D10] bg-[#1E45FB] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1738D8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3 w-3" /> Karya
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1">
          <button
            type="button"
            disabled={notes.length >= CANVAS_DOC_MAX_NOTES}
            onClick={onAddNote}
            className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-black/10 bg-[#F8F8F6] py-1.5 text-[10px] font-semibold text-[#0D0D10] transition-colors hover:border-[#0D0D10] hover:bg-[#CDF22B] disabled:opacity-35"
            title="Tambah Sticky Note"
          >
            <StickyNote className="h-3.5 w-3.5" />
            Note
          </button>
          <button
            type="button"
            disabled={zones.length >= CANVAS_DOC_MAX_ZONES}
            onClick={onAddZone}
            className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-black/10 bg-[#F8F8F6] py-1.5 text-[10px] font-semibold text-[#0D0D10] transition-colors hover:border-[#0D0D10] hover:bg-[#CDF22B] disabled:opacity-35"
            title="Tambah Label Zona"
          >
            <Type className="h-3.5 w-3.5" />
            Zona
          </button>
          <button
            type="button"
            disabled={photos.length >= CANVAS_DOC_MAX_PHOTOS}
            onClick={onAddPhoto}
            className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-black/10 bg-[#F8F8F6] py-1.5 text-[10px] font-semibold text-[#0D0D10] transition-colors hover:border-[#0D0D10] hover:bg-[#CDF22B] disabled:opacity-35"
            title="Tambah Foto Polaroid"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Foto
          </button>
          <button
            type="button"
            disabled={arrows.length >= CANVAS_DOC_MAX_ARROWS}
            onClick={onAddArrow}
            className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-black/10 bg-[#F8F8F6] py-1.5 text-[10px] font-semibold text-[#0D0D10] transition-colors hover:border-[#0D0D10] hover:bg-[#CDF22B] disabled:opacity-35"
            title="Tambah Panah Petunjuk"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            Panah
          </button>
        </div>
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
              className="mt-1.5 inline-flex min-h-0 items-center gap-1 rounded border border-amber-300 bg-white px-2 py-1 text-[10px] font-medium text-amber-900 hover:bg-amber-100"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Bersihkan kartu yatim
            </button>
          )}
        </div>
      )}

      <div className="magazine-panel-scroll flex-1 overflow-y-auto p-2.5">
        {doc.cards.length === 0 ? (
          <p className="px-2 py-5 text-center text-[11px] leading-relaxed text-[#64646E]">
            Belum ada kartu. Klik “Karya” untuk memilih project.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {doc.cards
              .slice()
              .reverse()
              .map((card) => {
                const project = projects[card.projectId];
                const selected = selection?.kind === 'card' && selection.id === card.projectId;
                if (!project) {
                  if (projectsLoading) return null;
                  return (
                    <li key={card.projectId}>
                      <button
                        type="button"
                        onClick={() => onSelect({ kind: 'card', id: card.projectId })}
                        className={`flex min-h-0 w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left ${
                          selected
                            ? 'border-amber-700 bg-amber-700 text-white'
                            : 'border-amber-200 bg-amber-50/70 text-amber-950 hover:bg-amber-100/70'
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${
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
                      onClick={() => onSelect({ kind: 'card', id: card.projectId })}
                      className={`flex min-h-0 w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors ${
                        selected
                          ? 'border-[1.5px] border-[#0D0D10] bg-white text-[#0D0D10]'
                          : 'border-black/10 bg-white text-[#2E2E35] hover:border-[#0D0D10]/45 hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <span className="h-8 w-8 shrink-0 overflow-hidden rounded border border-black/10 bg-[#F8F8F6]">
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
                        <span className="block truncate text-[11.5px] font-semibold">
                          {project.title}
                        </span>
                        <span className="block truncate font-mono text-[9.5px] text-[#64646E]">
                          {project.status === 'draft' ? 'draft' : 'live'} ·{' '}
                          {project.type || project.year}
                        </span>
                      </span>
                      {card.size && card.size !== 'md' ? (
                        <span className="rounded border border-[#0D0D10] bg-[#CDF22B] px-1 font-mono text-[9px] font-bold uppercase text-[#0D0D10]">
                          {card.size}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
          </ul>
        )}

        {/* Daftar Elemen Tambahan (Note, Zona, Foto, Panah) */}
        {totalDecor > 0 ? (
          <div className="mt-4 border-t border-black/10 pt-3">
            <p className="mb-1.5 px-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
              Elemen Kanvas ({totalDecor})
            </p>
            <ul className="space-y-1">
              {notes.map((note) => {
                const active = selection?.kind === 'note' && selection.id === note.id;
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: 'note', id: note.id })}
                      className={`flex min-h-0 w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                        active
                          ? 'border-[1.5px] border-[#0D0D10] bg-[#CDF22B] font-semibold text-[#0D0D10]'
                          : 'border-black/10 bg-white text-[#2E2E35] hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <StickyNote className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{note.text.trim() || 'Catatan kosong'}</span>
                    </button>
                  </li>
                );
              })}
              {zones.map((zone) => {
                const active = selection?.kind === 'zone' && selection.id === zone.id;
                return (
                  <li key={zone.id}>
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: 'zone', id: zone.id })}
                      className={`flex min-h-0 w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                        active
                          ? 'border-[1.5px] border-[#0D0D10] bg-[#CDF22B] font-semibold text-[#0D0D10]'
                          : 'border-black/10 bg-white text-[#2E2E35] hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <Type className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{zone.title || 'Zona'}</span>
                    </button>
                  </li>
                );
              })}
              {photos.map((photo) => {
                const active = selection?.kind === 'photo' && selection.id === photo.id;
                return (
                  <li key={photo.id}>
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: 'photo', id: photo.id })}
                      className={`flex min-h-0 w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                        active
                          ? 'border-[1.5px] border-[#0D0D10] bg-[#CDF22B] font-semibold text-[#0D0D10]'
                          : 'border-black/10 bg-white text-[#2E2E35] hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{photo.caption || 'Foto Polaroid'}</span>
                    </button>
                  </li>
                );
              })}
              {arrows.map((arrow) => {
                const active = selection?.kind === 'arrow' && selection.id === arrow.id;
                return (
                  <li key={arrow.id}>
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: 'arrow', id: arrow.id })}
                      className={`flex min-h-0 w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                        active
                          ? 'border-[1.5px] border-[#0D0D10] bg-[#CDF22B] font-semibold text-[#0D0D10]'
                          : 'border-black/10 bg-white text-[#2E2E35] hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{arrow.label || 'Panah Petunjuk'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

export default CardList;
