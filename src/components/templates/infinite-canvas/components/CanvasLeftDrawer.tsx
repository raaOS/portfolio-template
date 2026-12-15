'use client';

import React, { useEffect, useState } from 'react';
import { MessageCircle, Mail, StickyNote, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '@/contexts/LanguageContext';
import { localizeText, localizeWorkflowSteps } from '@/lib/i18n/contentLocalization';
import type { AboutData, SoftSkillItem } from '@/types/about';
import type { HardSkill } from '@/types/hardSkill';
import type { WorkExperience } from '@/types/experience';
import type { ContactData } from '@/types/contact';
import type { Testimonial } from '@/types/testimonial';
import type { SiteProfileHeader } from '@/types/template';
import { buildWhatsAppLink } from '@/utils/whatsappLink';
import { CanvasDrawerTitleBar } from './left-drawer/CanvasDrawerTitleBar';
import { CanvasAboutPanel } from './left-drawer/CanvasAboutPanel';
import { CanvasWhatsAppPanel } from './left-drawer/CanvasWhatsAppPanel';
import { CanvasContactPanel } from './left-drawer/CanvasContactPanel';
import { CanvasNotesPanel } from './left-drawer/CanvasNotesPanel';
import { NOTE_COLORS, type QuickNote } from './left-drawer/canvasNotes';

export type CanvasLeftPanelType = 'about' | 'wa' | 'contact' | 'notes';

interface CanvasLeftDrawerProps {
  activePanel: CanvasLeftPanelType | null;
  onClose: () => void;
  about?: AboutData;
  hardSkills?: HardSkill[];
  experiences?: WorkExperience[];
  contact?: ContactData;
  testimonials?: Testimonial[];
  site?: SiteProfileHeader;
}

export function CanvasLeftDrawer({
  activePanel,
  onClose,
  about,
  hardSkills,
  experiences,
  contact,
  testimonials,
  site,
}: CanvasLeftDrawerProps) {
  const { locale } = useLanguage();
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Local Sticky Notes state with localStorage persistence
  const [notes, setNotes] = useState<QuickNote[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('canvas_left_notes');
        if (saved) return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return [
      {
        id: '1',
        text: 'Halo! Selamat datang di Portfolio Infinite Canvas.\n\nJelajahi 10 karya terpilih di kanvas dengan drag dan scroll zoom. Klik salah satu karya untuk melihat detail proyek.',
        date: 'Baru Saja',
        color: NOTE_COLORS[0],
      },
      {
        id: '2',
        text: 'Quick Tip:\nBuka panel About Me untuk melihat profil lengkap, skill, dan pengalaman kerja. Gunakan WA untuk komunikasi langsung!',
        date: 'Kemarin',
        color: NOTE_COLORS[2],
      },
    ];
  });

  const [newNoteText, setNewNoteText] = useState('');

  // Persist notes
  useEffect(() => {
    try {
      localStorage.setItem('canvas_left_notes', JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleAddNote = () => {
    if (!newNoteText.trim()) return;
    const randomColor = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
    const newNote: QuickNote = {
      id: Date.now().toString(),
      text: newNoteText.trim(),
      date: 'Baru Saja',
      color: randomColor,
    };
    setNotes((prev) => [newNote, ...prev]);
    setNewNoteText('');
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  // Derive profile display info
  const profileName = site?.title || about?.hero?.title || 'Portfolio';
  const profileRole =
    about?.hero?.title && about.hero.title !== profileName
      ? about.hero.title
      : about?.professional?.motto?.badge || 'Creative Professional';
  const profileBio =
    about?.professional?.bio?.content ||
    about?.professional?.motto?.quote ||
    'Selamat datang di portofolio interaktif saya.';
  const avatarUrl =
    site?.avatarUrl ||
    (about?.hero?.backgroundTrail?.[0]
      ? typeof about.hero.backgroundTrail[0] === 'string'
        ? about.hero.backgroundTrail[0]
        : about.hero.backgroundTrail[0].src
      : undefined);
  const isAvailable = about?.hero?.availability?.status !== 'booked';
  const availabilityText =
    about?.hero?.availability?.text || (isAvailable ? 'Available for new projects' : 'Currently booked');

  // Contact info
  const email = contact?.info?.email || 'contact@example.com';
  const phone = contact?.info?.phone || '';
  const address = contact?.info?.address || '';
  const waUrl = buildWhatsAppLink(
    contact?.info?.socialMedia?.whatsapp || phone,
    'Halo! Saya tertarik dengan karya di portofolio Anda dan ingin berdiskusi lebih lanjut.'
  ) || '#';

  const copyEmail = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  // Kontak untuk chat macOS (FullPageChat) — pola sama dengan ContactWindow OS:
  // pesan visitor dikirim via /api/chat/send dan masuk sistem chat admin.
  const chatContactInfo = {
    email: contact?.info?.email,
    socialMedia: contact?.info?.socialMedia,
    headline: localizeText(contact?.content?.headline, locale),
    subtext: localizeText(contact?.content?.subtext, locale),
  };

  // Normalisasi soft skills (pola InterestsTab OS): items baru, fallback teks lama.
  const softSkills: SoftSkillItem[] =
    about?.softSkills?.items ||
    about?.softSkills?.texts?.map((text, i) => ({
      text,
      description: about?.softSkills?.descriptions?.[i] || '',
      isDraft: false,
    })) ||
    [];
  const visibleSoftSkills = softSkills.filter((item) => !item.isDraft);

  // Design philosophy workflow (pola PhilosophyTab OS) — flowchart reuse.
  const philosophy = about?.designPhilosophy;
  const philosophySteps = philosophy?.workflowSteps
    ? localizeWorkflowSteps(philosophy.workflowSteps, locale)
    : [];

  // Title per panel
  const panelTitles: Record<CanvasLeftPanelType, { title: string; subtitle: string; icon: React.ReactNode }> = {
    about: {
      title: 'About Me',
      subtitle: locale === 'en' ? 'Profile, Skills & Career History' : 'Profil, Keahlian & Riwayat Karir',
      icon: <User className="w-4 h-4 text-neutral-800 dark:text-neutral-200" />,
    },
    wa: {
      title: locale === 'en' ? 'WhatsApp & Testimonials' : 'WhatsApp & Testimoni',
      subtitle: locale === 'en' ? 'Direct Connection & Fast Response' : 'Koneksi Langsung & Respon Cepat',
      icon: <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
    },
    contact: {
      title: locale === 'en' ? 'Contact Me' : 'Hubungi Saya',
      subtitle: locale === 'en' ? 'Direct Inquiries, Socials & Messaging' : 'Kontak, Media Sosial & Pesan Langsung',
      icon: <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
    },
    notes: {
      title: locale === 'en' ? 'Notes & Memos' : 'Noted & Catatan',
      subtitle: locale === 'en' ? 'Interactive Visitor Sticky Notes' : 'Memo Interaktif Pengunjung',
      icon: <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
    },
  };

  return (
    <AnimatePresence>
      {activePanel && (
        <>
          {/* Backdrop Blur Overlay */}
          <motion.div
            key="left-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs cursor-pointer"
            aria-hidden="true"
          />

          {/* Left Slide Drawer */}
          <motion.div
            key="left-drawer-panel"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed top-0 left-0 bottom-0 z-50 w-full max-w-md sm:max-w-lg bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-r border-neutral-200 dark:border-neutral-800 flex flex-col select-text"
          >
            <CanvasDrawerTitleBar
              onClose={onClose}
              icon={panelTitles[activePanel].icon}
              title={panelTitles[activePanel].title}
            />

            {/* Panel Content Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* 1. ABOUT ME PANEL */}
              {activePanel === 'about' && (
                <CanvasAboutPanel
                  locale={locale}
                  profileName={profileName}
                  profileRole={profileRole}
                  profileBio={profileBio}
                  avatarUrl={avatarUrl}
                  isAvailable={isAvailable}
                  availabilityText={availabilityText}
                  hardSkills={hardSkills}
                  visibleSoftSkills={visibleSoftSkills}
                  experiences={experiences}
                  philosophy={philosophy}
                  philosophySteps={philosophySteps}
                />
              )}

              {/* 2. WA (WHATSAPP & TESTIMONIALS) PANEL */}
              {activePanel === 'wa' && (
                <CanvasWhatsAppPanel locale={locale} waUrl={waUrl} testimonials={testimonials} />
              )}

              {/* 3. HUBUNGI SAYA (CONTACT) PANEL */}
              {activePanel === 'contact' && (
                <CanvasContactPanel
                  locale={locale}
                  email={email}
                  phone={phone}
                  address={address}
                  copiedEmail={copiedEmail}
                  onCopyEmail={copyEmail}
                  socialMedia={contact?.info?.socialMedia}
                  chatContactInfo={chatContactInfo}
                />
              )}

              {/* 4. NOTED (STICKY NOTES) PANEL */}
              {activePanel === 'notes' && (
                <CanvasNotesPanel
                  notes={notes}
                  newNoteText={newNoteText}
                  onNewNoteTextChange={setNewNoteText}
                  onAddNote={handleAddNote}
                  onDeleteNote={handleDeleteNote}
                />
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
