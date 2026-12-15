'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';
import { useModalA11y } from '@/components/templates/infinite-canvas/hooks/useModalA11y';
import { EditorStage } from './EditorStage';

interface PreviewDialogProps {
  open: boolean;
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  onClose: () => void;
}

export function PreviewDialog({ open, doc, projects, onClose }: PreviewDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useModalA11y(open, panelRef);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="canvas-preview-title"
      tabIndex={-1}
      className="fixed inset-0 z-[12000] flex flex-col bg-[#f5f5f4] focus:outline-none"
    >
      <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-3">
        <div>
          <h2 id="canvas-preview-title" className="text-sm font-semibold text-neutral-900">
            Pratinjau draft
          </h2>
          <p className="text-[11px] text-neutral-500">
            Tampilan kartu sesuai draft saat ini (belum dipublish).
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
        >
          <X className="h-3.5 w-3.5" /> Tutup
        </button>
      </div>
      <EditorStage
        doc={doc}
        projects={projects}
        selectedProjectId={null}
        zoom={0.45}
        readOnly
        onSelect={() => undefined}
      />
    </div>,
    document.body
  );
}

export default PreviewDialog;
