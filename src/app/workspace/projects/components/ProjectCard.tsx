import React from 'react';
import Image from 'next/image';
import { CheckCircle2, Circle, GripVertical, Heart, MessageCircle, Pencil, Share2, Trash2 } from 'lucide-react';
import { Project } from '@/types/projects';
import { isVideoLink } from '@/lib/media';
import { getIconMap } from '@/constants/skillIcons';
import type { ShowcaseViewMode } from './ProjectToolbar';

const SHORT_TEMPLATE_LABELS: Record<string, string> = {
  'os-desktop': 'macOS',
  'infinite-canvas': 'Canvas',
  'spatial-gallery': 'Spatial',
  leafthrough: 'Majalah',
  'depth-scroll': 'Depth Scroll',
};

const FALLBACK_IMAGE =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect width='400' height='300' fill='%23F8F8F6'/%3E%3C/svg%3E";

function formatEngagementCount(value?: number) {
  const count = Number(value) || 0;
  if (count >= 1000000) return `${(count / 1000000).toFixed(1).replace(/\.0$/, '')}jt`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}rb`;
  return String(count);
}

interface ProjectCardProps {
  project: Project;
  viewMode: ShowcaseViewMode;
  isSelectionMode: boolean;
  selectedProjectIds: Set<string>;
  toggleProjectSelection: (id: string) => void;
  handleToggleProjectStatus: (project: Project) => void;
  setEditingProject: (project: Project) => void;
  handleDeleteProject: (id: string) => void;
  commentCount?: number;
  isPending?: boolean;
  priority?: boolean;
  eager?: boolean;
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
}

export const ProjectCard = ({
  project,
  viewMode,
  isSelectionMode,
  selectedProjectIds,
  toggleProjectSelection,
  handleToggleProjectStatus,
  setEditingProject,
  handleDeleteProject,
  commentCount = 0,
  isPending = false,
  priority = false,
  eager = false,
  dragHandleProps,
}: ProjectCardProps) => {
  const isPublished = project.status === 'published';
  const isSelected = selectedProjectIds.has(project.id);
  const shouldLoadEagerly = priority || eager;
  const likesCount = formatEngagementCount(project.likes);
  const commentsCount = formatEngagementCount(commentCount);
  const sharesCount = formatEngagementCount(project.shares);
  const isVideo = isVideoLink(project.cover);

  const handlePrimaryClick = () => {
    if (isSelectionMode) {
      toggleProjectSelection(project.id);
    } else {
      setEditingProject(project);
    }
  };

  const selectionCheckbox = (
    <button
      type="button"
      role="checkbox"
      aria-checked={isSelected}
      aria-label={`Pilih showcase ${project.title}`}
      onClick={() => toggleProjectSelection(project.id)}
      className={`inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-colors focus-visible:outline-none ${
        isSelected
          ? 'text-[#1E45FB]'
          : 'text-[#0D0D10]/45 hover:text-[#1E45FB]'
      }`}
    >
      {isSelected ? (
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Circle className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );

  const statusButton = (
    <button
      type="button"
      disabled={isPending}
      onClick={() => handleToggleProjectStatus(project)}
      aria-label={
        isPublished
          ? `Status Publik untuk ${project.title}. Klik untuk ubah ke Draf`
          : `Status Draf untuk ${project.title}. Klik untuk publikasikan`
      }
      title={isPublished ? 'Klik untuk jadikan Draf' : 'Klik untuk Publikasikan'}
      className={`inline-flex h-6 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs font-bold leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
        isPublished
          ? 'text-emerald-700 hover:text-[#1E45FB]'
          : 'text-[#64646E] hover:text-[#0D0D10]'
      }`}
    >
      {isPublished ? 'Publik' : 'Draf'}
    </button>
  );

  if (viewMode === 'list') {
    return (
      <div
        className={`flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 transition-colors sm:flex-nowrap ${
          isSelected
            ? 'border-[#1E45FB] bg-[#1E45FB]/[0.02]'
            : 'border-zinc-200 hover:border-zinc-400'
        }`}
      >
        {(isSelectionMode || dragHandleProps) && (
          <div className="flex flex-shrink-0 items-center gap-1.5">
            {isSelectionMode && selectionCheckbox}
            {dragHandleProps && (
              <button
                type="button"
                {...dragHandleProps}
                aria-label={`Geser urutan showcase ${project.title}`}
                title="Geser untuk mengubah urutan"
                className="flex h-7 w-6 min-h-0 min-w-0 cursor-grab items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E45FB]"
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Thumbnail */}
        <button
          type="button"
          onClick={handlePrimaryClick}
          aria-label={
            isSelectionMode
              ? `Pilih showcase ${project.title}`
              : `Edit showcase ${project.title}`
          }
          className="relative h-12 w-20 min-h-0 min-w-0 flex-shrink-0 cursor-pointer overflow-hidden rounded bg-[#F8F8F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          {isVideo ? (
            <video
              src={`${project.cover}#t=0.1`}
              className="h-full w-full object-cover"
              muted
              loop
              playsInline
              preload="metadata"
            />
          ) : (
            <Image
              src={project.cover || FALLBACK_IMAGE}
              alt={project.title}
              fill
              className="object-cover"
              sizes="80px"
              priority={priority}
              loading={shouldLoadEagerly ? 'eager' : 'lazy'}
            />
          )}
        </button>

        {/* Info Utama */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrimaryClick}
              className="min-h-0 min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-sm font-bold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              title={project.title}
            >
              {project.title}
            </button>
            {project.visibleTemplates && project.visibleTemplates.length > 0 && (
              <span className="text-[11px] font-medium text-[#64646E]">
                ({project.visibleTemplates.map((id) => SHORT_TEMPLATE_LABELS[id] ?? id).join(', ')})
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-[#64646E]">
            {project.client} · {project.year}
            {project.description ? ` — ${project.description}` : ''}
          </p>
        </div>

        {/* Statistik Ringkas */}
        <div
          className="hidden items-center gap-3 text-xs text-[#64646E] xl:flex"
          aria-label={`Interaksi: ${likesCount} suka, ${commentsCount} komentar, ${sharesCount} bagikan`}
        >
          <span className="inline-flex items-center gap-1 font-mono">
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            {likesCount}
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {commentsCount}
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            {sharesCount}
          </span>
        </div>

        {/* Status & Aksi — tanpa border & tanpa background kotak */}
        <div className="ml-auto flex flex-shrink-0 items-center gap-3">
          {statusButton}
          <button
            type="button"
            onClick={() => setEditingProject(project)}
            className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleDeleteProject(project.id)}
            aria-label={`Hapus showcase ${project.title}`}
            title="Hapus Showcase"
            className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <article
      className={`flex h-full flex-col overflow-hidden rounded-lg border bg-white transition-colors ${
        isSelected
          ? 'border-[#1E45FB] bg-[#1E45FB]/[0.02]'
          : 'border-zinc-200 hover:border-zinc-400'
      }`}
    >
      {/* Bar Kontrol Atas Kartu — bersih tanpa lingkaran pilih di mode normal */}
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2">
          {isSelectionMode && selectionCheckbox}
          {dragHandleProps && (
            <button
              type="button"
              {...dragHandleProps}
              aria-label={`Geser urutan showcase ${project.title}`}
              title="Geser untuk mengubah urutan"
              className="flex h-6 w-6 min-h-0 min-w-0 cursor-grab items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E45FB]"
            >
              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {statusButton}
      </div>

      {/* Area Media Cover — 100% bersih tanpa kotak overlay */}
      <div className="relative aspect-video overflow-hidden bg-[#F8F8F6]">
        <button
          type="button"
          onClick={handlePrimaryClick}
          aria-label={
            isSelectionMode
              ? `Pilih showcase ${project.title}`
              : `Edit showcase ${project.title}`
          }
          className="relative block h-full w-full min-h-0 min-w-0 cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E45FB]"
        >
          {isVideo ? (
            <video
              src={`${project.cover}#t=0.1`}
              className="h-full w-full object-cover"
              muted
              loop
              playsInline
              preload="metadata"
            />
          ) : (
            <Image
              src={project.cover || FALLBACK_IMAGE}
              alt={project.title}
              fill
              className="object-cover"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              priority={priority}
              loading={shouldLoadEagerly ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
            />
          )}
        </button>
      </div>

      {/* Isi Kartu */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-3 space-y-1.5">
          <h3 className="min-w-0">
            <button
              type="button"
              onClick={handlePrimaryClick}
              title={project.title}
              className="line-clamp-1 w-full min-h-0 min-w-0 cursor-pointer border-0 bg-transparent p-0 text-left text-base font-bold tracking-tight text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              {project.title}
            </button>
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-[#2E2E35]">
              {project.client} · {project.year}
            </p>
            {project.software && project.software.length > 0 && (
              <div className="flex items-center gap-1">
                {project.software.slice(0, 3).map((softwareKey) => (
                  <div
                    key={softwareKey}
                    title={softwareKey.replace(/_/g, ' ')}
                    className="h-4 w-4 flex-shrink-0"
                  >
                    {getIconMap('w-full h-full !text-[8px] !font-bold tracking-normal !rounded-sm')[
                      softwareKey.toLowerCase()
                    ] || (
                      <span className="flex h-full w-full items-center justify-center rounded bg-zinc-200 text-[8px] font-bold uppercase text-[#2E2E35]">
                        {softwareKey.slice(0, 2)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="line-clamp-2 text-xs leading-relaxed text-[#64646E]">
            {project.description}
          </p>

          {project.visibleTemplates && project.visibleTemplates.length > 0 && (
            <p className="pt-0.5 text-[11px] font-medium text-[#64646E]">
              Tampil di:{' '}
              <span className="font-semibold text-[#0D0D10]">
                {project.visibleTemplates.map((id) => SHORT_TEMPLATE_LABELS[id] ?? id).join(', ')}
              </span>
            </p>
          )}
        </div>

        {/* Footer Kartu: Interaksi Ringkas + Aksi Borderless */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-zinc-200 pt-3">
          <div
            className="flex items-center gap-2.5 text-xs text-[#64646E]"
            aria-label={`Interaksi: ${likesCount} suka, ${commentsCount} komentar, ${sharesCount} bagikan`}
          >
            <span className="inline-flex items-center gap-1 font-mono" title="Suka">
              <Heart className="h-3.5 w-3.5" aria-hidden="true" />
              {likesCount}
            </span>
            <span className="inline-flex items-center gap-1 font-mono" title="Komentar">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {commentsCount}
            </span>
            <span className="inline-flex items-center gap-1 font-mono" title="Bagikan">
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              {sharesCount}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setEditingProject(project)}
              className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleDeleteProject(project.id)}
              title="Hapus Showcase"
              aria-label={`Hapus showcase ${project.title}`}
              className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
