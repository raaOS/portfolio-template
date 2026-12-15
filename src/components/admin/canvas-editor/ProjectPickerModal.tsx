'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus } from 'lucide-react';
import type { Project } from '@/types/projects';
import { CANVAS_DOC_MAX_CARDS } from '@/lib/infinite-canvas/types';
import { useModalA11y } from '@/components/templates/infinite-canvas/hooks/useModalA11y';

interface ProjectPickerModalProps {
  open: boolean;
  projects: Project[];
  selectedIds: string[];
  onAdd: (project: Project) => void;
  onClose: () => void;
}

function thumbOf(cover?: string) {
  if (!cover) return null;
  return cover.endsWith('.mp4') ? cover.replace('.mp4', '.jpg') : cover;
}

export function ProjectPickerModal({
  open,
  projects,
  selectedIds,
  onAdd,
  onClose,
}: ProjectPickerModalProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  useModalA11y(open && mounted, panelRef);

  if (!open || !mounted) return null;

  const available = projects.filter((project) => !selectedIds.includes(project.id));
  const full = selectedIds.length >= CANVAS_DOC_MAX_CARDS;

  return createPortal(
    <div className="fixed inset-0 z-[12000] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="canvas-picker-title"
        tabIndex={-1}
        className="flex max-h-[80vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
          <div>
            <h2 id="canvas-picker-title" className="text-sm font-semibold text-neutral-900">
              Tambah kartu karya
            </h2>
            <p className="text-[11px] text-neutral-500">
              {selectedIds.length}/{CANVAS_DOC_MAX_CARDS} kartu dipakai
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {full ? (
          <p className="px-5 py-8 text-center text-sm text-neutral-500">
            Maksimal {CANVAS_DOC_MAX_CARDS} kartu. Hapus salah satu kartu dulu.
          </p>
        ) : available.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-neutral-500">
            Tidak ada project lain yang bisa ditambahkan.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-3">
            {available.map((project) => {
              const thumb = thumbOf(project.cover);
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onAdd(project)}
                  className="group flex flex-col overflow-hidden rounded-lg border border-neutral-200 text-left transition-colors hover:border-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                >
                  <span className="relative block aspect-[4/3] w-full bg-neutral-100">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={project.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : null}
                    <span className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] uppercase text-white">
                      {project.status === 'draft' ? 'draft' : 'live'}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-neutral-900">
                        {project.title}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-neutral-500">
                        {project.type || project.year}
                      </span>
                    </span>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-neutral-400 group-hover:text-neutral-900" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default ProjectPickerModal;
