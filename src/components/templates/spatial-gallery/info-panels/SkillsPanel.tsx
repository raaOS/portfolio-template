// Panel "Skills" di `SpatialInfoOverlay`.
// JSX dipindah apa adanya dari `SpatialInfoOverlay.tsx`.

import { Cpu, Sparkles } from 'lucide-react';
import type { Locale } from '@/contexts/LanguageContext';
import { localizeText } from '@/lib/i18n/contentLocalization';
import type { PortfolioTemplateData } from '@/types/template';
import type { SoftSkillItem } from '@/types/about';

interface SkillsPanelProps {
  locale: Locale;
  hardSkills: NonNullable<PortfolioTemplateData['hardSkills']>;
  visibleSoftSkills: SoftSkillItem[];
}

export function SkillsPanel({ locale, hardSkills, visibleSoftSkills }: SkillsPanelProps) {
  return (
    <div className="space-y-5">
      {hardSkills.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-white/70" />
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white/70">
              {locale === 'en' ? 'Technical Stack' : 'Keahlian Teknis'} ({hardSkills.length})
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {hardSkills.map((skill) => (
              <div
                key={skill.id}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2"
              >
                {skill.iconUrl ? (
                  <img
                    src={skill.iconUrl}
                    alt={skill.name}
                    className="h-5 w-5 shrink-0 rounded object-contain"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/15 text-[9px] font-bold">
                    {skill.name.charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">{skill.name}</span>
                  {skill.level && (
                    <span className="block font-mono text-[9px] text-white/40">
                      {skill.level}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {visibleSoftSkills.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-white/70" />
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white/70">
              {locale === 'en' ? 'Interpersonal Skills' : 'Keahlian Interpersonal'} (
              {visibleSoftSkills.length})
            </h3>
          </div>
          <div className="space-y-2">
            {visibleSoftSkills.map((item, idx) => (
              <div
                key={idx}
                className="space-y-1 rounded-xl border border-white/10 bg-white/5 p-3"
              >
                <span className="block text-xs font-bold">
                  {localizeText(item.text, locale)}
                </span>
                {item.description && (
                  <p className="whitespace-pre-line text-xs leading-relaxed text-neutral-400">
                    {localizeText(item.description, locale)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {hardSkills.length === 0 && visibleSoftSkills.length === 0 && (
        <p className="text-xs italic text-white/30">
          {locale === 'en' ? 'No skills to display.' : 'Belum ada keahlian ditampilkan.'}
        </p>
      )}
    </div>
  );
}
