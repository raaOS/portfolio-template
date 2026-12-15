// Panel "About" di `SpatialInfoOverlay`.
// JSX dipindah apa adanya dari `SpatialInfoOverlay.tsx`.

import type { Locale } from '@/contexts/LanguageContext';

interface AboutPanelProps {
  locale: Locale;
  profileName: string;
  profileRole: string;
  profileBio: string;
  avatarUrl?: string;
  isAvailable: boolean;
  availabilityText: string;
}

export function AboutPanel({
  locale,
  profileName,
  profileRole,
  profileBio,
  avatarUrl,
  isAvailable,
  availabilityText,
}: AboutPanelProps) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
        {avatarUrl ? (
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/15">
            <img
              src={avatarUrl}
              alt={profileName}
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-neutral-950">
            {profileName.charAt(0) || 'P'}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-[10px] text-white/80">
            <span
              className={`h-1.5 w-1.5 rounded-full ${isAvailable ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'}`}
            />
            <span className="font-mono font-medium">{availabilityText}</span>
          </div>
          <h2 className="truncate text-lg font-bold tracking-tight">{profileName}</h2>
          <p className="font-mono text-xs text-white/50">{profileRole}</p>
        </div>
      </div>

      {profileBio && (
        <div className="space-y-1.5">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white/40">
            {locale === 'en' ? 'About Me' : 'Tentang Saya'}
          </h3>
          <p className="whitespace-pre-line rounded-xl border border-white/10 bg-white/5 p-4 text-sm leading-relaxed text-neutral-200">
            {profileBio}
          </p>
        </div>
      )}
    </div>
  );
}
