// Konstanta + label panel untuk `SpatialInfoOverlay`.
// Dipindah apa adanya dari `SpatialInfoOverlay.tsx`.

import React from 'react';
import { Brain, FileText, Mail, MessageSquare, User } from 'lucide-react';

export type SpatialInfoPanelType = 'about' | 'contact' | 'testimonials' | 'skills' | 'cv';

export const PANEL_ICONS: Record<SpatialInfoPanelType, React.ReactNode> = {
  about: <User className="h-4 w-4" />,
  contact: <Mail className="h-4 w-4" />,
  testimonials: <MessageSquare className="h-4 w-4" />,
  skills: <Brain className="h-4 w-4" />,
  cv: <FileText className="h-4 w-4" />,
};

export function getPanelLabels(
  locale: string
): Record<SpatialInfoPanelType, { title: string; subtitle: string }> {
  return {
    about: {
      title: locale === 'en' ? 'About Me' : 'Tentang Saya',
      subtitle:
        locale === 'en' ? 'Profile & short biography' : 'Profil & biografi singkat',
    },
    contact: {
      title: locale === 'en' ? 'Contact Me' : 'Hubungi Saya',
      subtitle:
        locale === 'en' ? 'Info, socials & direct chat' : 'Info, media sosial & chat langsung',
    },
    testimonials: {
      title: locale === 'en' ? 'Testimonials' : 'Testimoni',
      subtitle: locale === 'en' ? 'What clients say' : 'Apa kata klien',
    },
    skills: {
      title: locale === 'en' ? 'Skills' : 'Keahlian',
      subtitle:
        locale === 'en' ? 'Technical & interpersonal' : 'Teknis & interpersonal',
    },
    cv: {
      title: locale === 'en' ? 'Curriculum Vitae' : 'Riwayat Karir',
      subtitle: locale === 'en' ? 'Work experience history' : 'Riwayat pengalaman kerja',
    },
  };
}
