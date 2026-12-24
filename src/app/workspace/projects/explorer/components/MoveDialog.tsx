'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import SmoothSelect from '@/components/ui/SmoothSelect';
import type { AnyExplorerNode } from '@/types/explorer';
import { getExplorerNodeDisplayName } from '@/lib/utils/explorerName';

export type MoveTarget = {
  id: string | null;
  label: string;
};

interface MoveDialogProps {
  node: AnyExplorerNode;
  targets: MoveTarget[];
  selectedParentId: string | null;
  isSubmitting?: boolean;
  onChangeSelectedParentId: (id: string | null) => void;
  onClose: () => void;
  onSubmit: () => void;
}

export default function MoveDialog({
  node,
  targets,
  selectedParentId,
  isSubmitting = false,
  onChangeSelectedParentId,
  onClose,
  onSubmit,
}: MoveDialogProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="ws-modal-root fixed inset-0 z-[1000] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="move-dialog-title"
    >
      <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white">
        <div className="flex items-start justify-between gap-3 rounded-t-lg border-b border-zinc-200 px-5 py-4">
          <div>
            <h2 id="move-dialog-title" className="text-sm font-bold text-[#0D0D10]">
              Pindahkan item
            </h2>
            <p className="mt-0.5 text-xs text-[#64646E]">
              Pilih folder tujuan untuk &ldquo;{getExplorerNodeDisplayName(node)}&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup dialog pindah"
            className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 disabled:opacity-45 focus-visible:underline"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-1.5 px-5 py-4">
          <label
            htmlFor="move-dialog-target"
            className="block text-xs font-semibold text-[#2E2E35]"
          >
            Folder tujuan
          </label>
          <SmoothSelect
            id="move-dialog-target"
            size="md"
            ariaLabel="Folder tujuan"
            disabled={isSubmitting}
            value={selectedParentId || 'root'}
            options={targets.map((target) => ({
              value: target.id || 'root',
              label: target.label,
            }))}
            onChange={(val) => onChangeSelectedParentId(val === 'root' ? null : val)}
          />
        </div>

        <div className="flex items-center justify-end gap-4 rounded-b-lg border-t border-zinc-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 disabled:opacity-45 focus-visible:underline"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="inline-flex h-9 min-h-0 min-w-[100px] cursor-pointer items-center justify-center rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            {isSubmitting ? 'Memindahkan…' : 'Pindahkan'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
