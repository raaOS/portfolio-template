'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';
import type { CanvasCenterpieceData } from '@/lib/infinite-canvas/layout';
import { EditorStage } from './EditorStage';

interface PreviewDialogProps {
  open: boolean;
  doc: InfiniteCanvasDoc;
  projects: Record<string, Project>;
  centerpiece?: CanvasCenterpieceData;
  onClose: () => void;
}

export function PreviewDialog({ open, doc, projects, centerpiece, onClose }: PreviewDialogProps) {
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
      className="fixed inset-0 z-[12000] flex flex-col bg-[#f5f5f4]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="canvas-preview-dialog-title"
    >
      <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-3">
        <div>
          <h2 id="canvas-preview-dialog-title" className="text-sm font-semibold text-neutral-900">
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
        centerpiece={centerpiece}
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
