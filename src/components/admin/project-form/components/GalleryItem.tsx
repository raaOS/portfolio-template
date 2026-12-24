'use client';
/**
 * Gallery Item — Kartu item galeri dengan preview, toggle tampil/sembunyi, dan hapus.
 * @module components/admin/project-form/components/GalleryItem
 */
import React from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { GalleryItem as GalleryItemType } from '@/types/projects';

interface GalleryItemProps {
  item: GalleryItemType;
  onRemove: () => void;
  onToggleActive: () => void;
}

export default function GalleryItem({ item, onRemove, onToggleActive }: GalleryItemProps) {
  const isVideo = item.kind === 'video';
  const isActive = item.isActive !== false;

  return (
    <div
      className={`overflow-hidden rounded-md border bg-white transition-colors ${
        isActive ? 'border-zinc-200' : 'border-zinc-200 opacity-65'
      }`}
    >
      {/* Bar kontrol di atas media — borderless, tanpa kotak menutupi gambar */}
      <div className="flex items-center justify-between gap-1 px-2 py-1">
        <button
          type="button"
          onClick={onToggleActive}
          aria-pressed={isActive}
          aria-label={isActive ? 'Sembunyikan media ini' : 'Tampilkan media ini'}
          title={isActive ? 'Tampil — klik untuk sembunyikan' : 'Tersembunyi — klik untuk tampilkan'}
          className={`inline-flex h-6 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-[11px] font-bold leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E45FB] ${
            isActive
              ? 'text-emerald-700 hover:text-[#1E45FB]'
              : 'text-[#64646E] hover:text-[#0D0D10]'
          }`}
        >
          {isActive ? (
            <Eye className="h-3 w-3" aria-hidden="true" />
          ) : (
            <EyeOff className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{isActive ? 'Tampil' : 'Sembunyi'}</span>
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Hapus media galeri"
          title="Hapus Media"
          className="flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E45FB]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="relative aspect-square overflow-hidden bg-[#F8F8F6]">
        {isVideo ? (
          <video
            src={item.src}
            className={`h-full w-full object-cover ${isActive ? '' : 'grayscale'}`}
            muted
            playsInline
          />
        ) : (
          <img
            src={item.src}
            alt={item.alt || 'Media galeri showcase'}
            className={`h-full w-full object-cover ${isActive ? '' : 'grayscale'}`}
          />
        )}
      </div>

      {item.alt && (
        <div className="border-t border-zinc-200 bg-white px-2 py-1">
          <p className="truncate text-[11px] font-medium text-[#2E2E35]">{item.alt}</p>
        </div>
      )}
    </div>
  );
}
