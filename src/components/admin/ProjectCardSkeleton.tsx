/**
 * Project Card Skeleton — Placeholder animasi untuk kartu dan baris Showcase.
 *
 * @module components/admin/ProjectCardSkeleton
 */
import React from 'react';

interface ProjectCardSkeletonProps {
  viewMode?: 'grid' | 'list';
}

export default function ProjectCardSkeleton({ viewMode = 'grid' }: ProjectCardSkeletonProps) {
  if (viewMode === 'list') {
    return (
      <div className="flex animate-pulse items-center gap-3 rounded-lg border-[1.5px] border-zinc-200 bg-white p-3 motion-reduce:animate-none">
        <div className="h-4 w-4 rounded bg-zinc-200" />
        <div className="h-12 w-20 flex-shrink-0 rounded bg-zinc-200" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-48 rounded bg-zinc-200" />
          <div className="h-3 w-72 max-w-full rounded bg-zinc-100" />
        </div>
        <div className="h-6 w-14 rounded bg-zinc-200" />
        <div className="h-8 w-16 rounded-md bg-zinc-200" />
      </div>
    );
  }

  return (
    <div className="flex h-full animate-pulse flex-col overflow-hidden rounded-lg border-[1.5px] border-zinc-200 bg-white motion-reduce:animate-none">
      <div className="relative aspect-video w-full border-b border-zinc-200 bg-zinc-100" />

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-3 space-y-2.5">
          <div className="h-5 w-3/4 rounded bg-zinc-200" />
          <div className="h-3.5 w-1/3 rounded bg-zinc-100" />
          <div className="space-y-1.5 pt-1">
            <div className="h-3 w-full rounded bg-zinc-100" />
            <div className="h-3 w-4/5 rounded bg-zinc-100" />
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-zinc-200 pt-3">
          <div className="h-3.5 w-24 rounded bg-zinc-100" />
          <div className="flex items-center gap-1.5">
            <div className="h-8 w-16 rounded-md bg-zinc-200" />
            <div className="h-8 w-8 rounded-md bg-zinc-100" />
          </div>
        </div>
      </div>
    </div>
  );
}
