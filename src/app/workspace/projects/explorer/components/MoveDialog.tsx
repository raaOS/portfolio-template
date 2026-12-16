'use client';

import React from 'react';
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
  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="move-dialog-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 id="move-dialog-title" className="text-base font-semibold text-gray-900">
            Pindah item
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Pilih folder tujuan untuk "{getExplorerNodeDisplayName(node)}".
          </p>
        </div>
        <div className="space-y-2 px-5 py-4">
          <label
            htmlFor="move-dialog-target"
            className="text-xs font-semibold uppercase tracking-wide text-gray-500"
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
        <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Memindahkan…' : 'Pindah'}
          </button>
        </div>
      </div>
    </div>
  );
}
