// Panel "Contact" di `SpatialInfoOverlay`.
// JSX dipindah apa adanya dari `SpatialInfoOverlay.tsx`.

import React from 'react';
import type { Locale } from '@/contexts/LanguageContext';
import { Check, Copy, Mail, MapPin, Phone } from 'lucide-react';
import FullPageChat from '@/components/chat/FullPageChat';
import type { ContactInfo } from '@/types/contact';

type ChatContactInfo = React.ComponentProps<typeof FullPageChat>['contactInfo'];

interface ContactPanelProps {
  locale: Locale;
  email: string;
  phone: string;
  address: string;
  copiedEmail: boolean;
  onCopyEmail: () => void;
  socialMedia?: ContactInfo['socialMedia'];
  chatContactInfo: ChatContactInfo;
}

export function ContactPanel({
  locale,
  email,
  phone,
  address,
  copiedEmail,
  onCopyEmail,
  socialMedia,
  chatContactInfo,
}: ContactPanelProps) {
  return (
    <div className="space-y-5">
      {(email || phone || address) && (
        <div className="space-y-2.5">
          {email && (
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 rounded-lg border border-white/15 bg-black/40 p-2 text-white/80">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] uppercase text-white/40">
                    Email
                  </span>
                  <a
                    href={`mailto:${email}`}
                    className="block truncate text-xs font-semibold hover:underline"
                  >
                    {email}
                  </a>
                </div>
              </div>
              <button
                type="button"
                onClick={onCopyEmail}
                className="rounded-lg p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                title={locale === 'en' ? 'Copy email' : 'Salin Email'}
              >
                {copiedEmail ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          )}
          {phone && (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="shrink-0 rounded-lg border border-white/15 bg-black/40 p-2 text-white/80">
                <Phone className="h-4 w-4" />
              </div>
              <div>
                <span className="block font-mono text-[10px] uppercase text-white/40">
                  {locale === 'en' ? 'Phone / WhatsApp' : 'Telepon / WhatsApp'}
                </span>
                <a href={`tel:${phone}`} className="text-xs font-semibold hover:underline">
                  {phone}
                </a>
              </div>
            </div>
          )}
          {address && (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="shrink-0 rounded-lg border border-white/15 bg-black/40 p-2 text-white/80">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <span className="block font-mono text-[10px] uppercase text-white/40">
                  {locale === 'en' ? 'Location' : 'Lokasi'}
                </span>
                <span className="text-xs font-semibold">{address}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {socialMedia && (
        <div className="space-y-2">
          <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-white/40">
            {locale === 'en' ? 'Social Media' : 'Media Sosial'}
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
                  className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 font-mono text-xs capitalize text-white/80 transition-colors hover:bg-white/20"
                >
                  {platform} ↗
                </a>
              ))}
          </div>
        </div>
      )}

      {/* Chat macOS — jalur pesan visitor sama dengan demo macOS */}
      <div className="space-y-3 border-t border-white/10 pt-4">
        <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-white/40">
          {locale === 'en' ? 'Send a Message' : 'Kirim Pesan Langsung'}
        </h4>
        <div
          data-testid="spatial-info-chat"
          className="h-[380px] overflow-hidden rounded-xl border border-white/15"
        >
          <FullPageChat embedded contactInfo={chatContactInfo} />
        </div>
      </div>
    </div>
  );
}
