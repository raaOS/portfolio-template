// Panel "WhatsApp & Testimoni" di `CanvasLeftDrawer`.
// JSX dipindah apa adanya dari `CanvasLeftDrawer.tsx`.

import { MessageCircle, Star } from 'lucide-react';
import type { Locale } from '@/contexts/LanguageContext';
import type { Testimonial } from '@/types/testimonial';

interface CanvasWhatsAppPanelProps {
  locale: Locale;
  waUrl: string;
  testimonials?: Testimonial[];
}

export function CanvasWhatsAppPanel({ locale, waUrl, testimonials }: CanvasWhatsAppPanelProps) {
  return (
    <div className="space-y-6">
      {/* WhatsApp Direct Hero Card */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/30 dark:border-emerald-500/20 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white">
            <MessageCircle className="w-5 h-5 fill-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Chat Langsung WhatsApp</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Respon cepat dalam hitungan jam</p>
          </div>
        </div>
        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
          Hubungi saya langsung di WhatsApp untuk mendiskusikan penawaran proyek, kolaborasi kreatif, atau sekadar menyapa.
        </p>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 fill-white" />
          <span>Mulai Obrolan WhatsApp ↗</span>
        </a>
      </div>

      {/* Client Testimonials Section */}
      {testimonials && testimonials.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
              {locale === 'en' ? 'Client Testimonials' : 'Testimoni Klien'} ({testimonials.length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {testimonials.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-neutral-900 dark:text-white text-xs font-bold">{t.name}</span>
                  {t.company && (
                    <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                      {t.company}
                    </span>
                  )}
                </div>
                <p className="text-neutral-600 dark:text-neutral-300 text-xs italic leading-relaxed">
                  &ldquo;{t.content || t.notificationText}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
