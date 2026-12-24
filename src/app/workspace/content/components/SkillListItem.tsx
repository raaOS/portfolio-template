'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pencil, Trash2, Wrench } from 'lucide-react';
import { HardSkill, HardSkillLevel } from '@/types/hardSkill';

interface SkillListItemProps {
  skill: HardSkill;
  sortable?: boolean;
  onEdit: (skill: HardSkill) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string) => void;
}

const LEVEL_LABELS: Record<HardSkillLevel, string> = {
  Beginner: 'Pemula',
  Intermediate: 'Menengah',
  Advanced: 'Mahir',
  Expert: 'Ahli',
};

export default function SkillListItem({
  skill,
  sortable = false,
  onEdit,
  onDelete,
  onToggleStatus,
}: SkillListItemProps) {
  const [failedIconUrl, setFailedIconUrl] = useState<string | null>(null);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: skill.id,
    disabled: !sortable,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isPublic = skill.isActive !== false;
  const hasValidIcon =
    Boolean(skill.iconUrl?.trim()) &&
    skill.iconUrl !== 'No Icon' &&
    failedIconUrl !== skill.iconUrl;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-start gap-3 py-3.5 transition-opacity ${
        isDragging ? 'z-20 bg-white opacity-90 shadow-sm' : ''
      } ${!isPublic ? 'opacity-60' : ''}`}
    >
      {/* Drag Handle */}
      {sortable && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Geser urutan ${skill.name}`}
          title="Seret untuk ubah urutan"
          className="mt-1 inline-flex h-7 w-6 min-h-0 min-w-0 flex-shrink-0 cursor-grab items-center justify-center border-0 bg-transparent text-[#64646E] transition-colors hover:text-[#1E45FB] active:cursor-grabbing focus-visible:underline"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {/* Ikon */}
      <div className="relative mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 p-1.5">
        {hasValidIcon ? (
          <Image
            src={skill.iconUrl}
            alt={skill.name}
            width={28}
            height={28}
            className="h-full w-full object-contain"
            unoptimized
            onError={() => setFailedIconUrl(skill.iconUrl)}
          />
        ) : (
          <Wrench className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        )}
      </div>

      {/* Info Utama — klik untuk langsung edit di tempat */}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onEdit(skill)}
          className="block w-full min-h-0 min-w-0 cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:underline"
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h4 className="text-sm font-bold text-[#0D0D10] transition-colors group-hover:text-[#1E45FB]">
              {skill.name}
            </h4>
            <span className="font-mono text-xs text-[#64646E]">
              {LEVEL_LABELS[skill.level] || skill.level}
            </span>
          </div>
          {skill.details && skill.details.length > 0 && (
            <p className="mt-1 truncate text-xs text-[#64646E]">{skill.details.join(' · ')}</p>
          )}
        </button>
      </div>

      {/* Aksi Kanan: Toggle Switch Publik/Draf + Edit + Hapus */}
      <div className="flex flex-shrink-0 items-center gap-3.5 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            aria-label={`Ubah status ${skill.name} ke ${isPublic ? 'Draf' : 'Publik'}`}
            onClick={() => onToggleStatus(skill.id)}
            className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
              isPublic ? 'bg-emerald-600' : 'bg-zinc-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                isPublic ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <span
            className={`w-10 text-xs font-semibold ${
              isPublic ? 'text-emerald-700' : 'text-[#64646E]'
            }`}
          >
            {isPublic ? 'Publik' : 'Draf'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onEdit(skill)}
          aria-label={`Edit ${skill.name}`}
          title="Edit"
          className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Edit</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(skill.id)}
          aria-label={`Hapus ${skill.name}`}
          title="Hapus"
          className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
