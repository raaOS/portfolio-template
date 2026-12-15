// Dropzone upload wallpaper (drag & drop + klik).
// JSX dipindah apa adanya dari `WallpaperManager.tsx`.

import React, { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import type { WallpaperUploadProfile } from '@/contexts/BackgroundUploadContext';
import { MAX_WALLPAPER_FILE_SIZE } from './wallpaperUploadConfig';

interface WallpaperUploadZoneProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  hasActiveUploads: boolean;
  uploadProfile: WallpaperUploadProfile;
  onFiles: (files: FileList | File[]) => void;
}

export function WallpaperUploadZone({
  fileInputRef,
  hasActiveUploads,
  uploadProfile,
  onFiles,
}: WallpaperUploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files) onFiles(e.dataTransfer.files);
      }}
      onClick={() => fileInputRef.current?.click()}
      className={`border-3 relative aspect-video cursor-pointer rounded-xl border-dashed ${
        hasActiveUploads
          ? 'border-amber-400 bg-amber-50/20'
          : isDragOver
            ? 'border-blue-500 bg-blue-50/20'
            : 'border-gray-200 bg-gray-50/50 hover:border-blue-400 hover:bg-blue-50/10'
      } group flex flex-col items-center justify-center gap-4 overflow-hidden transition-all`}
    >
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="video/mp4,video/webm,image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
        multiple
        onChange={(e) => e.target.files && onFiles(e.target.files)}
      />
      <div
        className={`pointer-events-none rounded-full p-4 shadow-sm transition-transform ${
          hasActiveUploads ? 'bg-amber-50 text-amber-500' : 'bg-white text-blue-500 group-hover:scale-110'
        }`}
      >
        {hasActiveUploads ? <Loader2 size={32} className="animate-spin" /> : <Plus size={32} />}
      </div>
      <div className="pointer-events-none text-center">
        <h4 className="font-semibold text-gray-700">
          {hasActiveUploads ? 'Uploading in background...' : 'Upload Video'}
        </h4>
        <p className="mt-1 text-xs text-gray-400">
          {hasActiveUploads
            ? 'Safe to close window'
            : `Min. 1920x1080 · Max. ${MAX_WALLPAPER_FILE_SIZE / 1024 / 1024} MB · Encode ${
                uploadProfile === 'ultra' ? 'Ultra (2160p)' : 'High (1440p)'
              }`}
        </p>
      </div>
    </div>
  );
}
