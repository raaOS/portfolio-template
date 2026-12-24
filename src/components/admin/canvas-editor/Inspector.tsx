'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { AboutData, CardAttachmentStyle } from '@/types/about';
import type { Project } from '@/types/projects';
import type {
  CanvasArrowItem,
  CanvasCardDoc,
  CanvasGridStyle,
  CanvasItemSize,
  CanvasNoteItem,
  CanvasNoteTone,
  CanvasPhotoItem,
  CanvasZoneItem,
  InfiniteCanvasDoc,
} from '@/lib/infinite-canvas/types';
import { ATTACHMENT_LABELS, attachmentLabel } from '@/lib/infinite-canvas/attachments';
import {
  CANVAS_BOARD_OPTIONS,
  CANVAS_SURFACE_PRESETS,
  MAX_DEFAULT_ZOOM,
  MIN_DEFAULT_ZOOM,
} from '@/lib/infinite-canvas/layout';
import SmoothSelect from '@/components/ui/SmoothSelect';
import SlidingSegmented from '@/components/admin/magazine-editor/SlidingSegmented';
import MediaPickerModal from '@/components/admin/magazine-editor/MediaPickerModal';
import type { CanvasSelection } from './EditorStage';

interface InspectorProps {
  doc: InfiniteCanvasDoc;
  selection: CanvasSelection;
  selectedCard: CanvasCardDoc | null;
  selectedProject?: Project;
  projects: Project[];
  aboutData?: AboutData;
  csrfToken: string;
  projectsLoading?: boolean;
  onUpdateCard: (patch: Partial<CanvasCardDoc>, commit: boolean) => void;
  onUpdateNote: (noteId: string, patch: Partial<CanvasNoteItem>, commit: boolean) => void;
  onUpdateZone: (zoneId: string, patch: Partial<CanvasZoneItem>, commit: boolean) => void;
  onUpdatePhoto: (photoId: string, patch: Partial<CanvasPhotoItem>, commit: boolean) => void;
  onUpdateArrow: (arrowId: string, patch: Partial<CanvasArrowItem>, commit: boolean) => void;
  onUpdateDoc: (patch: Partial<InfiniteCanvasDoc>) => void;
  onRemoveSelected: () => void;
  onMoveLayer: (direction: 'up' | 'down') => void;
  onEditProject: () => void;
  onAutoArrange: (mode: 'scatter' | 'grid') => void;
  onAddArrowFromNote: (note: CanvasNoteItem) => void;
}

const ATTACHMENT_OPTIONS: Array<CardAttachmentStyle | 'auto'> = [
  'auto',
  'paperclip',
  'tape',
  'pin',
  'none',
];

const DECOR_ATTACHMENT_OPTIONS: Array<{ value: CardAttachmentStyle; label: string }> = [
  { value: 'none', label: 'Tanpa' },
  { value: 'tape', label: 'Tape' },
  { value: 'pin', label: 'Pin' },
  { value: 'paperclip', label: 'Klip' },
];

const GRID_OPTIONS: ReadonlyArray<{ value: CanvasGridStyle; label: string }> = [
  { value: 'dots', label: 'Dots' },
  { value: 'grid', label: 'Grid' },
  { value: 'blank', label: 'Blank' },
];

const SIZE_OPTIONS: ReadonlyArray<{ value: CanvasItemSize; label: string }> = [
  { value: 'sm', label: 'S' },
  { value: 'md', label: 'M' },
  { value: 'lg', label: 'L' },
];

const NOTE_TONE_OPTIONS: ReadonlyArray<{
  value: CanvasNoteTone;
  label: string;
  swatch: string;
}> = [
  { value: 'yellow', label: 'Kuning', swatch: '#FEF3B7' },
  { value: 'white', label: 'Putih', swatch: '#FFFFFF' },
  { value: 'lime', label: 'Acid Lime', swatch: '#CDF22B' },
  { value: 'dark', label: 'Gelap', swatch: '#0D0D10' },
];

export function Inspector({
  doc,
  selection,
  selectedCard,
  selectedProject,
  projects,
  aboutData,
  csrfToken,
  projectsLoading = false,
  onUpdateCard,
  onUpdateNote,
  onUpdateZone,
  onUpdatePhoto,
  onUpdateArrow,
  onUpdateDoc,
  onRemoveSelected,
  onMoveLayer,
  onEditProject,
  onAutoArrange,
  onAddArrowFromNote,
}: InspectorProps) {
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);

  const isOrphanSelected = Boolean(
    selection?.kind === 'card' && selectedCard && !selectedProject && !projectsLoading
  );
  const selectedNote =
    selection?.kind === 'note' ? (doc.notes ?? []).find((n) => n.id === selection.id) ?? null : null;
  const selectedZone =
    selection?.kind === 'zone' ? (doc.zones ?? []).find((z) => z.id === selection.id) ?? null : null;
  const selectedPhoto =
    selection?.kind === 'photo'
      ? (doc.photos ?? []).find((p) => p.id === selection.id) ?? null
      : null;
  const selectedArrow =
    selection?.kind === 'arrow'
      ? (doc.arrows ?? []).find((a) => a.id === selection.id) ?? null
      : null;

  return (
    <>
      <div className="magazine-panel-scroll flex h-full w-[290px] shrink-0 flex-col overflow-y-auto border-l border-black/10 bg-white">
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
                Hapus kartu ini agar tidak menghalangi Publish.
              </p>
            </div>
            <button
              type="button"
              onClick={onRemoveSelected}
              className="flex min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Hapus kartu yatim
            </button>
          </div>
        ) : selection?.kind === 'card' && selectedCard && selectedProject ? (
          <>
            <div className="border-b border-black/10 p-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
                Kartu terpilih
              </p>
              <h3 className="mt-1 truncate text-sm font-bold text-[#0D0D10]">
                {selectedProject.title}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#64646E]">
                {selectedProject.status === 'draft' ? 'Draft project' : 'Published'} ·{' '}
                {selectedProject.type || 'project'}
              </p>
              <button
                type="button"
                onClick={onEditProject}
                className="mt-3 flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-[#0D0D10] bg-white px-3 text-xs font-semibold text-[#0D0D10] transition-colors hover:bg-[#CDF22B]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Edit konten project
              </button>
            </div>

            <div className="space-y-4 p-4">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[#0D0D10]">
                  Ukuran Kartu (Hero Highlight)
                </p>
                <SlidingSegmented
                  ariaLabel="Ukuran kartu karya"
                  value={selectedCard.size ?? 'md'}
                  options={SIZE_OPTIONS}
                  onChange={(size) => onUpdateCard({ size }, true)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] font-medium text-[#64646E]">
                  X
                  <input
                    type="number"
                    value={Math.round(selectedCard.x)}
                    onChange={(event) =>
                      onUpdateCard({ x: Number(event.target.value) || 0 }, true)
                    }
                    className="mt-1 h-8 w-full rounded-md border border-black/15 px-2 font-mono text-xs text-[#0D0D10]"
                  />
                </label>
                <label className="text-[11px] font-medium text-[#64646E]">
                  Y
                  <input
                    type="number"
                    value={Math.round(selectedCard.y)}
                    onChange={(event) =>
                      onUpdateCard({ y: Number(event.target.value) || 0 }, true)
                    }
                    className="mt-1 h-8 w-full rounded-md border border-black/15 px-2 font-mono text-xs text-[#0D0D10]"
                  />
                </label>
              </div>

              <label className="block text-[11px] font-medium text-[#64646E]">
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
                  className="mt-2 w-full accent-[#1E45FB]"
                />
              </label>

              <div>
                <p className="text-[11px] font-medium text-[#64646E]">Tempelan</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {ATTACHMENT_OPTIONS.map((option) => {
                    const active =
                      option === 'auto'
                        ? !selectedCard.attachment
                        : selectedCard.attachment === option;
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
                        className={`h-7 min-h-0 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]'
                            : 'border-black/15 bg-white text-[#2E2E35] hover:border-[#0D0D10]'
                        }`}
                      >
                        {option === 'auto' ? 'Otomatis' : ATTACHMENT_LABELS[option]}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[10px] text-[#64646E]">
                  Aktif: {attachmentLabel(selectedCard.attachment)}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[#64646E]">Urutan layer</p>
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onMoveLayer('up')}
                    className="flex h-7 min-h-0 flex-1 items-center justify-center gap-1 rounded-md border border-black/15 bg-white px-2 text-[11px] font-medium text-[#0D0D10] hover:border-[#0D0D10]"
                  >
                    <ArrowUp className="h-3 w-3" /> Depan
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveLayer('down')}
                    className="flex h-7 min-h-0 flex-1 items-center justify-center gap-1 rounded-md border border-black/15 bg-white px-2 text-[11px] font-medium text-[#0D0D10] hover:border-[#0D0D10]"
                  >
                    <ArrowDown className="h-3 w-3" /> Belakang
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onRemoveSelected}
                className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Hapus kartu
              </button>
            </div>
          </>
        ) : selectedNote ? (
          <div className="space-y-4 p-4">
            <div className="border-b border-black/10 pb-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
                Sticky Note
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-[#0D0D10]">Catatan Kertas</h3>
            </div>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Isi Catatan ({selectedNote.text.length}/400)
              <textarea
                rows={4}
                maxLength={400}
                value={selectedNote.text}
                onChange={(e) => onUpdateNote(selectedNote.id, { text: e.target.value }, true)}
                placeholder="Tulis catatan singkat, fun fact, atau info open commission..."
                className="mt-1 w-full rounded-md border border-black/15 p-2 text-xs text-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
              />
            </label>

            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#64646E]">Warna Kertas</p>
              <div className="grid grid-cols-2 gap-1.5">
                {NOTE_TONE_OPTIONS.map((tone) => {
                  const active = selectedNote.tone === tone.value;
                  return (
                    <button
                      key={tone.value}
                      type="button"
                      onClick={() => onUpdateNote(selectedNote.id, { tone: tone.value }, true)}
                      className={`flex h-8 min-h-0 items-center gap-2 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[1.5px] border-[#0D0D10] bg-[#F8F8F6] text-[#0D0D10]'
                          : 'border-black/15 bg-white text-[#2E2E35] hover:border-[#0D0D10]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/25"
                        style={{ backgroundColor: tone.swatch }}
                      />
                      {tone.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#64646E]">Tempelan</p>
              <SmoothSelect
                size="sm"
                ariaLabel="Tempelan catatan"
                value={selectedNote.attachment ?? 'tape'}
                options={DECOR_ATTACHMENT_OPTIONS}
                onChange={(attachment) => onUpdateNote(selectedNote.id, { attachment }, true)}
              />
            </div>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Rotasi ({Math.round(selectedNote.rotate)}°)
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={Math.round(selectedNote.rotate)}
                onChange={(e) =>
                  onUpdateNote(selectedNote.id, { rotate: Number(e.target.value) }, true)
                }
                className="mt-1.5 w-full accent-[#1E45FB]"
              />
            </label>

            <button
              type="button"
              onClick={() => onAddArrowFromNote(selectedNote)}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-[#0D0D10] bg-[#CDF22B] px-3 text-xs font-semibold text-[#0D0D10] hover:bg-[#c2e81f]"
            >
              <ArrowUpRight className="h-3.5 w-3.5" /> Buat Panah dari Note ini
            </button>

            <button
              type="button"
              onClick={onRemoveSelected}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus catatan
            </button>
          </div>
        ) : selectedZone ? (
          <div className="space-y-4 p-4">
            <div className="border-b border-black/10 pb-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
                Label Zona
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-[#0D0D10]">Judul Area Kanvas</h3>
            </div>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Judul Zona
              <input
                type="text"
                maxLength={60}
                value={selectedZone.title}
                onChange={(e) => onUpdateZone(selectedZone.id, { title: e.target.value }, true)}
                placeholder="Misal: BRANDING"
                className="mt-1 h-8 w-full rounded-md border border-black/15 px-2.5 text-xs font-semibold text-[#0D0D10]"
              />
            </label>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Subjudul (Opsional)
              <input
                type="text"
                maxLength={120}
                value={selectedZone.subtitle || ''}
                onChange={(e) => onUpdateZone(selectedZone.id, { subtitle: e.target.value }, true)}
                placeholder="Misal: IDENTITAS VISUAL 2024–2026"
                className="mt-1 h-8 w-full rounded-md border border-black/15 px-2.5 text-xs text-[#0D0D10]"
              />
            </label>

            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#64646E]">Ukuran Teks</p>
              <SlidingSegmented
                ariaLabel="Ukuran label zona"
                value={selectedZone.size ?? 'md'}
                options={SIZE_OPTIONS}
                onChange={(size) => onUpdateZone(selectedZone.id, { size }, true)}
              />
            </div>

            <button
              type="button"
              onClick={onRemoveSelected}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus zona
            </button>
          </div>
        ) : selectedPhoto ? (
          <div className="space-y-4 p-4">
            <div className="border-b border-black/10 pb-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
                Foto Polaroid
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-[#0D0D10]">Foto Lepas / Kliping</h3>
            </div>

            {selectedPhoto.mediaUrl ? (
              <div className="overflow-hidden rounded-md border border-black/10 bg-[#F8F8F6]">
                <img
                  src={selectedPhoto.mediaUrl}
                  alt={selectedPhoto.caption || 'Pratinjau foto'}
                  className="h-28 w-full object-cover"
                />
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setPhotoPickerOpen(true)}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-[#0D0D10] bg-[#1E45FB] px-3 text-xs font-semibold text-white hover:bg-[#1738D8]"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {selectedPhoto.mediaUrl ? 'Ganti / Unggah Foto' : 'Pilih / Unggah Foto'}
            </button>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Caption (Opsional)
              <input
                type="text"
                maxLength={120}
                value={selectedPhoto.caption || ''}
                onChange={(e) =>
                  onUpdatePhoto(selectedPhoto.id, { caption: e.target.value }, true)
                }
                placeholder="Misal: Sketsa awal di studio..."
                className="mt-1 h-8 w-full rounded-md border border-black/15 px-2.5 text-xs text-[#0D0D10]"
              />
            </label>

            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#64646E]">Ukuran</p>
              <SlidingSegmented
                ariaLabel="Ukuran foto polaroid"
                value={selectedPhoto.size ?? 'md'}
                options={SIZE_OPTIONS}
                onChange={(size) => onUpdatePhoto(selectedPhoto.id, { size }, true)}
              />
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#64646E]">Tempelan</p>
              <SmoothSelect
                size="sm"
                ariaLabel="Tempelan foto"
                value={selectedPhoto.attachment ?? 'tape'}
                options={DECOR_ATTACHMENT_OPTIONS}
                onChange={(attachment) => onUpdatePhoto(selectedPhoto.id, { attachment }, true)}
              />
            </div>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Rotasi ({Math.round(selectedPhoto.rotate)}°)
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={Math.round(selectedPhoto.rotate)}
                onChange={(e) =>
                  onUpdatePhoto(selectedPhoto.id, { rotate: Number(e.target.value) }, true)
                }
                className="mt-1.5 w-full accent-[#1E45FB]"
              />
            </label>

            <button
              type="button"
              onClick={onRemoveSelected}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus foto
            </button>
          </div>
        ) : selectedArrow ? (
          <div className="space-y-4 p-4">
            <div className="border-b border-black/10 pb-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
                Panah Petunjuk
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-[#0D0D10]">Garis Penghubung</h3>
              <p className="mt-1 text-[11px] text-[#64646E]">
                Tarik titik putih (pangkal) atau titik kuning (ujung) langsung di kanvas.
              </p>
            </div>

            <label className="block text-[11px] font-medium text-[#64646E]">
              Label Singkat (Opsional)
              <input
                type="text"
                maxLength={60}
                value={selectedArrow.label || ''}
                onChange={(e) => onUpdateArrow(selectedArrow.id, { label: e.target.value }, true)}
                placeholder="Misal: Favorit 2026"
                className="mt-1 h-8 w-full rounded-md border border-black/15 px-2.5 text-xs text-[#0D0D10]"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0D0D10]">
              <input
                type="checkbox"
                checked={selectedArrow.curved !== false}
                onChange={(e) =>
                  onUpdateArrow(selectedArrow.id, { curved: e.target.checked }, true)
                }
                className="h-4 w-4 rounded border-black/20 accent-[#1E45FB]"
              />
              Garis melengkung (Sketsa)
            </label>

            {doc.cards.length > 0 ? (
              <div>
                <p className="mb-1 text-[11px] font-medium text-[#64646E]">
                  Arahkan Ujung ke Kartu Karya
                </p>
                <SmoothSelect
                  size="sm"
                  ariaLabel="Arahkan panah ke kartu karya"
                  value=""
                  placeholder="Pilih kartu tujuan..."
                  options={doc.cards.map((c) => {
                    const p = projects.find((item) => item.id === c.projectId);
                    return { value: c.projectId, label: p?.title || c.projectId };
                  })}
                  onChange={(projectId) => {
                    const target = doc.cards.find((c) => c.projectId === projectId);
                    if (target) {
                      onUpdateArrow(
                        selectedArrow.id,
                        { toX: target.x, toY: target.y - 120 },
                        true
                      );
                    }
                  }}
                />
              </div>
            ) : null}

            <button
              type="button"
              onClick={onRemoveSelected}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Hapus panah
            </button>
          </div>
        ) : (
          <div className="space-y-5 p-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64646E]">
                Pengaturan canvas
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-[#0D0D10]">Area & Suasana Meja</h3>
            </div>

            {/* Ukuran Area Kanvas */}
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-[#0D0D10]">Ukuran Area Kanvas</p>
              <SmoothSelect
                size="sm"
                ariaLabel="Ukuran Area Kanvas"
                value={doc.boardSize ?? 'compact'}
                options={CANVAS_BOARD_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: `${opt.label} (${opt.dimensions})`,
                }))}
                onChange={(boardSize) => onUpdateDoc({ boardSize })}
              />
            </div>

            {/* Tema Permukaan Meja (1 Klik) */}
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-[#0D0D10]">
                Tema Permukaan Meja (1 Klik)
              </p>
              <div className="space-y-1.5">
                {CANVAS_SURFACE_PRESETS.map((preset) => {
                  const active = (doc.surface ?? 'brutalist') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdateDoc({ surface: preset.id })}
                      className={`flex min-h-0 w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[1.5px] border-[#0D0D10] bg-[#CDF22B]/25'
                          : 'border-black/10 bg-white hover:border-[#0D0D10]'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-semibold text-[#0D0D10]">
                          {preset.name}
                        </span>
                        <span className="block truncate text-[10px] text-[#64646E]">
                          {preset.tagline}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                        <span
                          className="h-4 w-4 rounded-full border border-black/20"
                          style={{ backgroundColor: preset.bg }}
                        />
                        <span
                          className="h-4 w-4 rounded-full border border-black/20"
                          style={{ backgroundColor: preset.ink }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gaya Grid */}
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-[#0D0D10]">Gaya Grid</p>
              <SlidingSegmented
                ariaLabel="Gaya grid kanvas"
                value={doc.gridStyle}
                options={GRID_OPTIONS}
                onChange={(gridStyle) => onUpdateDoc({ gridStyle })}
              />
            </div>

            {/* Zoom Awal */}
            <label className="block text-[11px] font-medium text-[#64646E]">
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
                className="mt-2 w-full accent-[#1E45FB]"
              />
            </label>

            {/* Formasi Otomatis */}
            <div className="border-t border-black/10 pt-4">
              <p className="mb-2 text-[11px] font-semibold text-[#0D0D10]">Susun Kartu Otomatis</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={doc.cards.length === 0}
                  onClick={() => onAutoArrange('scatter')}
                  className="inline-flex h-8 min-h-0 items-center justify-center gap-1 rounded-md border border-[#0D0D10] bg-white px-2 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:opacity-40"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Acak Rapi
                </button>
                <button
                  type="button"
                  disabled={doc.cards.length === 0}
                  onClick={() => onAutoArrange('grid')}
                  className="inline-flex h-8 min-h-0 items-center justify-center gap-1 rounded-md border border-[#0D0D10] bg-white px-2 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:opacity-40"
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Grid Rapi
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <MediaPickerModal
        open={photoPickerOpen}
        csrfToken={csrfToken}
        projects={projects}
        aboutData={aboutData}
        uploadFolder="assets/templates/infinite-canvas/media"
        onClose={() => setPhotoPickerOpen(false)}
        onSelect={(url, alt) => {
          if (selectedPhoto) {
            onUpdatePhoto(
              selectedPhoto.id,
              {
                mediaUrl: url,
                caption: selectedPhoto.caption || alt || '',
              },
              true
            );
          }
        }}
      />
    </>
  );
}

export default Inspector;
