// Panel "CV" di `SpatialInfoOverlay`.
// JSX dipindah apa adanya dari `SpatialInfoOverlay.tsx`.

import { Briefcase } from 'lucide-react';
import type { Locale } from '@/contexts/LanguageContext';
import type { PortfolioTemplateData } from '@/types/template';

interface CvPanelProps {
  locale: Locale;
  experiences: NonNullable<PortfolioTemplateData['experiences']>;
}

export function CvPanel({ locale, experiences }: CvPanelProps) {
  return (
    <div className="space-y-3">
      {experiences.length > 0 ? (
        experiences.map((exp, idx) => (
          <div
            key={exp.id || idx}
            className="relative space-y-1 border-l-2 border-white/15 pl-4"
          >
            <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-white ring-4 ring-neutral-950" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">{exp.position}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/60">
                {exp.year}
              </span>
            </div>
            <p className="text-xs font-medium text-white/60">{exp.company}</p>
            {exp.description && exp.description.length > 0 && (
              <p className="text-xs leading-relaxed text-neutral-400">
                {Array.isArray(exp.description) ? exp.description.join(' ') : exp.description}
              </p>
            )}
          </div>
        ))
      ) : (
        <div className="flex items-center gap-2 text-white/30">
          <Briefcase className="h-4 w-4" />
          <p className="text-xs italic">
            {locale === 'en' ? 'No experience data found.' : 'Belum ada data pengalaman.'}
          </p>
        </div>
      )}
    </div>
  );
}
