'use client';
/**
 * Gallery Group — Komponen grup galeri dengan judul dan multi-upload media.
 * @module components/admin/project-form/components/GalleryGroup
 */
import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import GalleryItem from './GalleryItem';
import { GalleryGroup as GalleryGroupType, GalleryItem as GalleryItemType } from '@/types/projects';

interface GalleryGroupProps {
  group: GalleryGroupType;
  index: number;
  disabled?: boolean;
  onRemove: (groupId: string) => void;
  onUpdateName: (groupId: string, name: string) => void;
  onAddFiles: (groupId: string, files: FileList | null) => void;
  onRemoveItem: (groupId: string, itemIndex: number) => void;
  onToggleItemActive: (groupId: string, itemIndex: number) => void;
}

export default function GalleryGroup({
  group,
  disabled = false,
  onRemove,
  onUpdateName,
  onAddFiles,
  onRemoveItem,
  onToggleItemActive,
}: GalleryGroupProps) {
  return (
    <div className="space-y-3 rounded-lg border-[1.5px] border-[#0D0D10]/20 bg-[#F8F8F6] p-3">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2">
        <input
          type="text"
          value={group.name}
          aria-label="Nama grup galeri"
          onChange={(e) => onUpdateName(group.id, e.target.value)}
          placeholder="Nama grup (contoh: Eksplorasi Logo)"
          className="h-8 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 text-xs font-bold text-[#0D0D10] placeholder:font-normal placeholder:text-[#64646E] hover:border-zinc-300 focus:border-[#1E45FB] focus:bg-white focus:outline-none"
        />

        <button
          type="button"
          onClick={() => onRemove(group.id)}
          aria-label={`Hapus grup ${group.name || 'galeri'}`}
          title="Hapus Grup"
          className="flex h-8 w-8 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {group.items.map((item: GalleryItemType, itemIndex: number) => (
          <GalleryItem
            key={`${group.id}-${itemIndex}`}
            item={item}
            onRemove={() => onRemoveItem(group.id, itemIndex)}
            onToggleActive={() => onToggleItemActive(group.id, itemIndex)}
          />
        ))}

        <label
          className={`flex aspect-square flex-col items-center justify-center gap-1.5 rounded-md border-[1.5px] border-dashed border-[#0D0D10]/35 bg-white text-[#2E2E35] transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1E45FB] ${
            disabled
              ? 'cursor-not-allowed opacity-50'
              : 'cursor-pointer hover:border-[#0D0D10] hover:bg-[#CDF22B]'
          }`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold">Tambah Media</span>
          <input
            type="file"
            multiple
            accept="image/*,video/*"
            disabled={disabled}
            className="sr-only"
            onChange={(event) => {
              onAddFiles(group.id, event.target.files);
              event.target.value = '';
            }}
          />
        </label>
      </div>
    </div>
  );
}
