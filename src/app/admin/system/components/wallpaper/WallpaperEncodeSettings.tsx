// Kontrol blur + pilihan kualitas encode wallpaper.
// JSX dipindah apa adanya dari `WallpaperManager.tsx`.

import type { WallpaperUploadProfile } from '@/contexts/BackgroundUploadContext';

interface WallpaperEncodeSettingsProps {
  blurValue: number;
  onBlurChange: (value: number) => void;
  onBlurCommit: (value: number) => void;
  uploadProfile: WallpaperUploadProfile;
  onProfileChange: (profile: WallpaperUploadProfile) => void;
  hasActiveUploads: boolean;
}

export function WallpaperEncodeSettings({
  blurValue,
  onBlurChange,
  onBlurCommit,
  uploadProfile,
  onProfileChange,
  hasActiveUploads,
}: WallpaperEncodeSettingsProps) {
  return (
    <>
      <div className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4">
        <div className="mb-2 flex items-center justify-between">
          <label className="block text-sm font-medium text-gray-700">
            Blur Intensity (0-20px)
          </label>
          <span className="rounded border border-gray-200 bg-white px-2 py-1 font-mono text-sm text-gray-600">
            {blurValue}px
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="20"
          step="1"
          value={blurValue}
          onChange={(e) => onBlurChange(parseInt(e.target.value))}
          onPointerUp={(e) => onBlurCommit(parseInt((e.target as HTMLInputElement).value))}
          onMouseUp={(e) => onBlurCommit(parseInt((e.target as HTMLInputElement).value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-blue-600"
        />
        <p className="mt-2 text-xs text-gray-500">
          Geser untuk mengatur tingkat keburaman wallpaper desktop. 0 = Tajam.
        </p>
      </div>

      {/* Encode Quality Toggle */}
      <div className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-gray-700">Upload Quality</label>
            <p className="mt-0.5 text-xs text-gray-500">
              Kualitas encode untuk video wallpaper baru. Pilihan bertahan sampai tab ini ditutup.
            </p>
          </div>
          {hasActiveUploads && (
            <span
              className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-amber-700"
              title="Ubah profile selesai upload selesai"
            >
              Locked
            </span>
          )}
        </div>
        <div role="radiogroup" aria-label="Wallpaper encode profile" className="grid grid-cols-2 gap-2">
          {(
            [
              {
                value: 'high' as WallpaperUploadProfile,
                label: 'High',
                sub: '1440p · CRF 18',
                hint: 'Sweet spot untuk monitor 1080p / 24" QHD. ~10-20 MB.',
              },
              {
                value: 'ultra' as WallpaperUploadProfile,
                label: 'Ultra',
                sub: '2160p · CRF 20',
                hint: 'Pakai kalau target monitor 4K. ~30-50 MB.',
              },
            ] as const
          ).map((opt) => {
            const isSelected = uploadProfile === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={hasActiveUploads}
                onClick={() => onProfileChange(opt.value)}
                title={opt.hint}
                className={`flex flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-200'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                } ${hasActiveUploads ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
              >
                <span className="text-sm font-semibold">{opt.label}</span>
                <span
                  className={`font-mono text-[10px] uppercase tracking-wider ${
                    isSelected ? 'text-blue-600' : 'text-gray-500'
                  }`}
                >
                  {opt.sub}
                </span>
                <span className="mt-1 text-[11px] leading-snug text-gray-500">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
