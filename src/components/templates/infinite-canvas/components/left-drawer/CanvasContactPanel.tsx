// Panel "Hubungi Saya" di `CanvasLeftDrawer`.
// JSX dipindah apa adanya dari `CanvasLeftDrawer.tsx`.

import React from 'react';
import { Check, Copy, Mail, MapPin, Phone } from 'lucide-react';
import type { Locale } from '@/contexts/LanguageContext';
import FullPageChat from '@/components/chat/FullPageChat';
import type { ContactInfo } from '@/types/contact';

type ChatContactInfo = React.ComponentProps<typeof FullPageChat>['contactInfo'];

interface CanvasContactPanelProps {
  locale: Locale;
  email: string;
  phone: string;
  address: string;
  copiedEmail: boolean;
  onCopyEmail: () => void;
  socialMedia?: ContactInfo['socialMedia'];
  chatContactInfo: ChatContactInfo;
}

export function CanvasContactPanel({
  locale,
  email,
  phone,
  address,
  copiedEmail,
  onCopyEmail,
  socialMedia,
  chatContactInfo,
}: CanvasContactPanelProps) {
  return (
    <div className="space-y-6">
      {/* Contact info list */}
      <div className="space-y-2.5">
        {email && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase text-neutral-400 block">Email</span>
                <a
                  href={`mailto:${email}`}
                  className="text-xs font-semibold text-neutral-900 dark:text-white hover:underline truncate block"
                >
                  {email}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={onCopyEmail}
              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
              title="Salin Email"
            >
              {copiedEmail ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        )}

        {phone && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60">
            <div className="p-2 rounded-lg bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-neutral-400 block">Telepon / WhatsApp</span>
              <a
                href={`tel:${phone}`}
                className="text-xs font-semibold text-neutral-900 dark:text-white hover:underline"
              >
                {phone}
              </a>
            </div>
          </div>
        )}

        {address && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60">
            <div className="p-2 rounded-lg bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-neutral-400 block">Lokasi</span>
              <span className="text-xs font-semibold text-neutral-900 dark:text-white">{address}</span>
            </div>
          </div>
        )}
      </div>

      {/* Social Media Links */}
      {socialMedia && (
        <div className="space-y-2">
          <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
            Media Sosial & Jejaring
          </h4>
          <div className="flex flex-wrap gap-2">
            {Object.entries(socialMedia)
              .filter(([, url]) => Boolean(url))
              .map(([platform, url]) => (
                <a
                  key={platform}
                  href={typeof url === 'string' && url.startsWith('http') ? url : `https://${url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700 text-xs font-mono text-neutral-700 dark:text-neutral-300 capitalize transition-colors"
                >
                  {platform} ↗
                </a>
              ))}
          </div>
        </div>
      )}

      {/* Chat macOS (FullPageChat) — pesan visitor masuk sistem chat admin,
          jalur yang sama dengan jendela Contact di demo macOS (parity). */}
      <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
        <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
          {locale === 'en' ? 'Send a Message' : 'Kirim Pesan Langsung'}
        </h4>
        <div className="h-[420px] rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700">
          <FullPageChat embedded contactInfo={chatContactInfo} />
        </div>
      </div>
    </div>
  );
}
