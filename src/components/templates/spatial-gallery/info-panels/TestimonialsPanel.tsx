// Panel "Testimonials" di `SpatialInfoOverlay`.
// JSX dipindah apa adanya dari `SpatialInfoOverlay.tsx`.

import { Star } from 'lucide-react';
import type { PortfolioTemplateData } from '@/types/template';

interface TestimonialsPanelProps {
  testimonials: NonNullable<PortfolioTemplateData['testimonials']>;
}

export function TestimonialsPanel({ testimonials }: TestimonialsPanelProps) {
  return (
    <div className="space-y-3">
      {testimonials.length > 0 ? (
        testimonials.map((t) => (
          <div
            key={t.id}
            className="space-y-1.5 rounded-xl border border-white/10 bg-white/5 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">{t.name}</span>
              {t.company && (
                <span className="font-mono text-[10px] text-white/40">{t.company}</span>
              )}
            </div>
            <p className="text-xs italic leading-relaxed text-neutral-300">
              &ldquo;{t.content || t.notificationText}&rdquo;
            </p>
          </div>
        ))
      ) : (
        <Star className="mx-auto h-6 w-6 text-white/20" />
      )}
    </div>
  );
}
