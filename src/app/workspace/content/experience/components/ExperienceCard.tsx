'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Building2, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { WorkExperience } from '@/types/experience';

interface ExperienceCardProps {
  work: WorkExperience;
  sortable?: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
}

export default function ExperienceCard({
  work,
  sortable = false,
  onEdit,
  onDelete,
  onToggleStatus,
}: ExperienceCardProps) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: work.id,
    disabled: !sortable,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isPublic = work.isActive !== false;
  const hasValidLogo = Boolean(work.imageUrl?.trim()) && failedLogoUrl !== work.imageUrl;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative flex items-start gap-3 py-4 transition-opacity ${
        isDragging ? 'z-20 bg-white opacity-90 shadow-sm' : ''
      } ${!isPublic ? 'opacity-65' : ''}`}
    >
      {/* Drag Handle */}
      {sortable && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Geser urutan ${work.position}`}
          title="Seret untuk ubah urutan"
          className="mt-1 inline-flex h-7 w-6 min-h-0 min-w-0 flex-shrink-0 cursor-grab items-center justify-center border-0 bg-transparent text-[#64646E] transition-colors hover:text-[#1E45FB] active:cursor-grabbing focus-visible:underline"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {/* Logo Perusahaan */}
      <div className="relative mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
        {hasValidLogo && work.imageUrl ? (
          <Image
            src={work.imageUrl}
            alt={work.company}
            fill
            className="object-cover"
            sizes="40px"
            unoptimized
            onError={() => setFailedLogoUrl(work.imageUrl || null)}
          />
        ) : (
          <Building2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        )}
      </div>

      {/* Konten Utama (klik untuk langsung edit di tempat) */}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onEdit}
          className="block w-full min-h-0 min-w-0 cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:underline"
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="text-sm font-bold text-[#0D0D10] transition-colors group-hover:text-[#1E45FB]">
              {work.position}
            </h3>
            <span className="text-xs font-medium text-[#2E2E35]">· {work.company}</span>
          </div>

          {(work.year || work.duration) && (
            <p className="mt-0.5 font-mono text-xs text-[#64646E]">
              {[work.year, work.duration].filter(Boolean).join(' · ')}
            </p>
          )}
        </button>

        {work.description && work.description.length > 0 && (
          <ul className="mt-2 space-y-1">
            {work.description.slice(0, 3).map((desc, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs leading-relaxed text-[#2E2E35]"
              >
                <span className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-zinc-400" />
                <span>{desc}</span>
              </li>
            ))}
            {work.description.length > 3 && (
              <li className="pl-3 text-xs text-[#64646E]">
                +{work.description.length - 3} poin lainnya
              </li>
            )}
          </ul>
        )}
      </div>

      {/* Aksi Kanan — toggle switch Publik/Draf + aksi borderless */}
      <div className="flex flex-shrink-0 items-center gap-3.5 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            aria-label={`Ubah status ${work.position} ke ${isPublic ? 'Draf' : 'Publik'}`}
            onClick={onToggleStatus}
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
          onClick={onEdit}
          aria-label={`Edit ${work.position}`}
          title="Edit"
          className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Edit</span>
        </button>

        <button
          type="button"
          onClick={onDelete}
          aria-label={`Hapus ${work.position}`}
          title="Hapus"
          className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
