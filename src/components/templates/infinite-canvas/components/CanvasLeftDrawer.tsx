'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  User,
  MessageCircle,
  Mail,
  StickyNote,
  Phone,
  MapPin,
  Star,
  Cpu,
  Briefcase,
  Copy,
  Check,
  Plus,
  Minus,
  Trash2,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { useLanguage } from '@/contexts/LanguageContext';
import FullPageChat from '@/components/chat/FullPageChat';
import { FlowchartProcess } from '@/components/ui/FlowchartProcess';
import {
  localizeText,
  localizeWorkflowSteps,
} from '@/lib/i18n/contentLocalization';
import { isVideoSource } from '@/lib/mediaPreview';
import type { AboutData, SoftSkillItem } from '@/types/about';
import type { HardSkill } from '@/types/hardSkill';
import type { WorkExperience } from '@/types/experience';
import type { ContactData } from '@/types/contact';
import type { Testimonial } from '@/types/testimonial';
import type { SiteProfileHeader } from '@/types/template';
import { buildWhatsAppLink } from '@/utils/whatsappLink';
import { useModalA11y } from '../hooks/useModalA11y';
import { resolveAboutPhotoGallery } from '@/constants/photoGallery';
import { AboutPhotoGallery } from '@/components/shared/AboutPhotoGallery';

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

interface QuickNote {
  id: string;
  text: string;
  date: string;
  color: string;
}

const NOTE_COLORS = [
  'bg-amber-100 border-amber-300 text-amber-950',
  'bg-yellow-100 border-yellow-300 text-yellow-950',
  'bg-blue-100 border-blue-300 text-blue-950',
  'bg-emerald-100 border-emerald-300 text-emerald-950',
];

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
  const prefersReducedMotion = useReducedMotion();
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [failedSkillIds, setFailedSkillIds] = useState<Record<string, true>>({});
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalA11y(Boolean(activePanel), panelRef);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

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
        text: 'Halo! Selamat datang di Portfolio Infinite Canvas.\n\nJelajahi karya terpilih di kanvas dengan drag dan scroll zoom. Klik salah satu karya untuk melihat detail proyek.',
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
    if (!activePanel) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePanel, onClose]);

  const handleAddNote = () => {
    if (!newNoteText.trim()) return;
    const randomColor = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
    const newNote: QuickNote = {
      id: Date.now().toString(),
      text: newNoteText.trim(),
      date: locale === 'en' ? 'Just now' : 'Baru Saja',
      color: randomColor,
    };
    setNotes((prev) => [newNote, ...prev]);
    setNewNoteText('');
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  // Derive profile display info
  const profileName = about?.hero?.name?.trim() || site?.title || about?.hero?.title || 'Portfolio';
  const profileRole =
    about?.hero?.role?.trim() ||
    (about?.hero?.title && about.hero.title !== profileName
      ? about.hero.title
      : about?.professional?.motto?.badge || (locale === 'en' ? 'Creative Professional' : 'Profesional Kreatif'));
  const profileBio =
    about?.professional?.bio?.content ||
    about?.professional?.motto?.quote ||
    '';
  const avatarUrl =
    about?.hero?.avatarUrl !== undefined
      ? about.hero.avatarUrl.trim() || undefined
      : site?.avatarUrl ||
        (about?.hero?.backgroundTrail?.[0]
          ? typeof about.hero.backgroundTrail[0] === 'string'
            ? about.hero.backgroundTrail[0]
            : about.hero.backgroundTrail[0].src
          : undefined);
  const isAvailable = about?.hero?.availability?.status !== 'booked';
  const availabilityText =
    about?.hero?.availability?.text ||
    (isAvailable
      ? locale === 'en'
        ? 'Available for new projects'
        : 'Tersedia untuk proyek baru'
      : locale === 'en'
        ? 'Currently booked'
        : 'Sedang booked');

  // Contact info (jujur: jangan pakai email/WA placeholder palsu)
  const email = contact?.info?.email?.trim() || '';
  const phone = contact?.info?.phone?.trim() || '';
  const address = contact?.info?.address?.trim() || '';
  const waUrl = buildWhatsAppLink(
    contact?.info?.socialMedia?.whatsapp || phone,
    locale === 'en'
      ? 'Hello! I am interested in your portfolio work and would like to discuss further.'
      : 'Halo! Saya tertarik dengan karya di portofolio Anda dan ingin berdiskusi lebih lanjut.'
  );
  const hasSocialLinks = Boolean(
    contact?.info?.socialMedia &&
      Object.values(contact.info.socialMedia).some((value) => Boolean(value))
  );

  const copyEmail = () => {
    if (!navigator.clipboard || !email) return;
    try {
      void navigator.clipboard.writeText(email).catch(() => {});
      setCopiedEmail(true);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedEmail(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Clipboard unavailable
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
  const philosophySteps =
    philosophy?.enabled !== false && philosophy?.workflowSteps
      ? localizeWorkflowSteps(philosophy.workflowSteps, locale)
      : [];

  const resolvedGallery = resolveAboutPhotoGallery(about?.photoGallery);
  const activeGalleryPhotos = resolvedGallery.photos.filter(
    (p) => p.isActive !== false && Boolean(p.url?.trim())
  );
  const showGallery = resolvedGallery.enabled !== false && activeGalleryPhotos.length > 0;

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
          {/* Backdrop Blur Overlay (inert, tidak menambah tab stop) */}
          <motion.button
            key="left-drawer-backdrop"
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm cursor-pointer border-0 p-0"
          />

          {/* Left Slide Drawer */}
          <motion.div
            key="left-drawer-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={panelTitles[activePanel].title}
            tabIndex={-1}
            initial={prefersReducedMotion ? { opacity: 0 } : { x: '-100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: '-100%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', damping: 28, stiffness: 300 }
            }
            className="fixed top-0 left-0 bottom-0 z-50 w-full max-w-md sm:max-w-lg bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-r border-neutral-200 dark:border-neutral-800 flex flex-col select-text outline-none"
          >
            {/* macOS Window Title Bar */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10 bg-gray-100/90 dark:bg-neutral-800/90 backdrop-blur-md select-none shrink-0">
              {/* macOS Window Title Bar */}
              <div className="group/traffic flex items-center gap-[7px] shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={locale === 'en' ? 'Close panel' : 'Tutup panel'}
                  style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
                  className="relative p-0 m-0 border-0 rounded-full bg-[#FF5F57] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 focus-visible:ring-2 focus-visible:ring-black/60 focus-visible:ring-offset-1 shrink-0"
                >
                  <X className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={locale === 'en' ? 'Minimize panel' : 'Minimalkan panel'}
                  style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
                  className="relative p-0 m-0 border-0 rounded-full bg-[#FEBC2E] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 focus-visible:ring-2 focus-visible:ring-black/60 focus-visible:ring-offset-1 shrink-0"
                >
                  <Minus className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={locale === 'en' ? 'Collapse panel' : 'Lipat panel'}
                  style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
                  className="relative p-0 m-0 border-0 rounded-full bg-[#28C840] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 focus-visible:ring-2 focus-visible:ring-black/60 focus-visible:ring-offset-1 shrink-0"
                >
                  <Plus className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
                </button>
                <div className="ml-2.5 flex items-center gap-2">
                  {panelTitles[activePanel].icon}
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    {panelTitles[activePanel].title}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={locale === 'en' ? 'Close panel' : 'Tutup panel'}
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                title={locale === 'en' ? 'Close (Esc)' : 'Tutup (Esc)'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Panel Content Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* 1. ABOUT ME PANEL */}
              {activePanel === 'about' && (
                <div className="space-y-6">
                  {/* Profile Card */}
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/60">
                    {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                      <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-700 shrink-0">
                        {isVideoSource(avatarUrl) ? (
                          <video
                            key={avatarUrl}
                            src={avatarUrl}
                            muted
                            loop
                            playsInline
                            autoPlay
                            aria-label={profileName}
                            className="w-full h-full object-cover"
                            onError={() => setFailedAvatarUrl(avatarUrl)}
                          />
                        ) : (
                          <img
                            src={avatarUrl}
                            alt={profileName}
                            className="w-full h-full object-cover"
                            onError={() => setFailedAvatarUrl(avatarUrl)}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="w-20 h-20 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center text-2xl font-bold shrink-0">
                        {profileName.charAt(0) || 'P'}
                      </div>
                    )}

                    <div className="flex-1 text-center sm:text-left space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-[10px] text-neutral-700 dark:text-neutral-300 mb-1">
                        <span className={`h-1.5 w-1.5 rounded-full ${isAvailable ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                        <span className="font-mono font-medium">{availabilityText}</span>
                      </div>
                      <h2 className="text-lg font-bold text-neutral-900 dark:text-white tracking-tight">{profileName}</h2>
                      <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{profileRole}</p>
                    </div>
                  </div>

                  {/* Bio */}
                  {profileBio && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-400 dark:text-neutral-500 font-semibold">
                        {locale === 'en' ? 'About Me' : 'Tentang Saya'}
                      </h3>
                      <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line bg-white dark:bg-neutral-900/60 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800">
                        {profileBio}
                      </p>
                    </div>
                  )}

                  {/* Hard Skills Matrix */}
                  {hardSkills && hardSkills.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                        <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
                          {locale === 'en' ? 'Skills & Technology' : 'Keahlian & Teknologi'} ({hardSkills.length})
                        </h3>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {hardSkills.map((skill) => (
                          <div
                            key={skill.id}
                            className="flex items-center gap-2 p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60"
                          >
                            {skill.iconUrl && !failedSkillIds[skill.id] ? (
                              <img
                                src={skill.iconUrl}
                                alt={skill.name}
                                className="w-5 h-5 object-contain rounded shrink-0"
                                onError={() =>
                                  setFailedSkillIds((prev) => ({ ...prev, [skill.id]: true }))
                                }
                              />
                            ) : (
                              <div className="w-5 h-5 rounded bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center text-[9px] font-bold text-neutral-800 dark:text-neutral-200 shrink-0">
                                {skill.name.charAt(0)}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="text-neutral-900 dark:text-white text-xs font-medium block truncate">
                                {skill.name}
                              </span>
                              {skill.level && (
                                <span className="text-[9px] font-mono text-neutral-500 dark:text-neutral-400 block">
                                  {skill.level}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Soft Skills (Interpersonal) — parity panel Skillset macOS */}
                  {visibleSoftSkills.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                        <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
                          {locale === 'en' ? 'Interpersonal Skills' : 'Keahlian Interpersonal'} (
                          {visibleSoftSkills.length})
                        </h3>
                      </div>
                      <div className="space-y-2">
                        {visibleSoftSkills.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/60 space-y-1"
                          >
                            <span className="text-neutral-900 dark:text-white text-xs font-bold block">
                              {localizeText(item.text, locale)}
                            </span>
                            {item.description && (
                              <p className="text-neutral-600 dark:text-neutral-400 text-xs leading-relaxed whitespace-pre-line">
                                {localizeText(item.description, locale)}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Career Experience */}
                  {experiences && experiences.filter((exp) => exp.isActive !== false).length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                        <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
                          {locale === 'en' ? 'Work Experience' : 'Pengalaman Kerja'} (
                          {experiences.filter((exp) => exp.isActive !== false).length})
                        </h3>
                      </div>
                      <div className="space-y-3 pl-2">
                        {experiences
                          .filter((exp) => exp.isActive !== false)
                          .map((exp, idx) => (
                            <div
                              key={exp.id || idx}
                              className="relative pl-4 border-l-2 border-neutral-200 dark:border-neutral-700 space-y-1"
                            >
                              <span className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-neutral-900 dark:bg-white ring-4 ring-white dark:ring-neutral-900" />
                              <div className="flex items-start gap-2.5">
                                {exp.imageUrl?.trim() && (
                                  <img
                                    src={exp.imageUrl}
                                    alt={exp.company}
                                    className="mt-0.5 h-7 w-7 shrink-0 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white object-cover"
                                  />
                                )}
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-neutral-900 dark:text-white text-xs font-bold">{exp.position}</span>
                                    {exp.year && (
                                      <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded shrink-0">
                                        {exp.year}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-neutral-600 dark:text-neutral-400 text-xs font-medium">{exp.company}</p>
                                  {exp.description && exp.description.length > 0 && (
                                    <p className="text-neutral-500 dark:text-neutral-400 text-xs leading-relaxed">
                                      {Array.isArray(exp.description) ? exp.description.join(' ') : exp.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Design Philosophy (flowchart workflow) — parity tab Philosophy macOS */}
                  {philosophySteps.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                      <div className="flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                        <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 font-bold">
                          {localizeText(philosophy?.heading || 'Design Philosophy', locale)}
                        </h3>
                      </div>
                      {philosophy?.subheading && (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {localizeText(philosophy.subheading, locale)}
                        </p>
                      )}
                      <FlowchartProcess workflowSteps={philosophySteps} />
                    </div>
                  )}

                  {/* Personal Photo Gallery (Editorial Masonry + Lightbox) */}
                  {showGallery && (
                    <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                      <AboutPhotoGallery
                        photos={activeGalleryPhotos}
                        heading={locale === 'en' ? 'Photo Gallery' : resolvedGallery.heading}
                        subheading={resolvedGallery.subheading}
                        theme="light"
                        columns={2}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 2. WA (WHATSAPP & TESTIMONIALS) PANEL */}
              {activePanel === 'wa' && (
                <div className="space-y-6">
                  {/* WhatsApp Direct (baris tenang tanpa kartu gradient/ikon berwarna) */}
                  <div className="space-y-3 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                    <div className="flex items-start gap-3">
                      <MessageCircle
                        className="mt-0.5 w-4 h-4 shrink-0 text-neutral-700 dark:text-neutral-300"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                          {locale === 'en' ? 'WhatsApp Direct Chat' : 'Chat Langsung WhatsApp'}
                        </h3>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {locale === 'en'
                            ? 'Direct messaging channel'
                            : 'Saluran pesan langsung'}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      {locale === 'en'
                        ? 'Contact me directly on WhatsApp to discuss project inquiries, creative collaborations, or just say hello.'
                        : 'Hubungi saya langsung di WhatsApp untuk mendiskusikan penawaran proyek, kolaborasi kreatif, atau sekadar menyapa.'}
                    </p>
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-semibold text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-white"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {locale === 'en' ? 'Start WhatsApp Chat ↗' : 'Mulai Obrolan WhatsApp ↗'}
                        </span>
                      </a>
                    ) : (
                      <p className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 px-3 py-2.5 text-xs italic text-neutral-500 dark:text-neutral-400">
                        {locale === 'en'
                          ? 'WhatsApp contact has not been configured yet.'
                          : 'Nomor WhatsApp belum diatur.'}
                      </p>
                    )}
                  </div>

                  {/* Client Testimonials Section */}
                  {testimonials && testimonials.length > 0 ? (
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
                  ) : (
                    <p className="text-xs italic text-neutral-500 dark:text-neutral-400">
                      {locale === 'en' ? 'No testimonials yet.' : 'Belum ada testimoni.'}
                    </p>
                  )}
                </div>
              )}

              {/* 3. HUBUNGI SAYA (CONTACT) PANEL */}
              {activePanel === 'contact' && (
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
                          onClick={copyEmail}
                          aria-label={
                            copiedEmail
                              ? locale === 'en'
                                ? 'Email copied'
                                : 'Email disalin'
                              : locale === 'en'
                                ? 'Copy email'
                                : 'Salin email'
                          }
                          className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                          title={locale === 'en' ? 'Copy email' : 'Salin Email'}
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
                          <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                            {locale === 'en' ? 'Phone / WhatsApp' : 'Telepon / WhatsApp'}
                          </span>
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
                          <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                            {locale === 'en' ? 'Location' : 'Lokasi'}
                          </span>
                          <span className="text-xs font-semibold text-neutral-900 dark:text-white">{address}</span>
                        </div>
                      </div>
                    )}

                    {!email && !phone && !address && !hasSocialLinks && (
                      <p className="text-xs italic text-neutral-500 dark:text-neutral-400">
                        {locale === 'en'
                          ? 'Direct contact details are not available yet.'
                          : 'Detail kontak langsung belum tersedia.'}
                      </p>
                    )}
                  </div>

                  {/* Social Media Links */}
                  {hasSocialLinks && contact?.info?.socialMedia && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
                        {locale === 'en' ? 'Social Media & Links' : 'Media Sosial & Jejaring'}
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(contact.info.socialMedia)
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
              )}

              {/* 4. NOTED (STICKY NOTES) PANEL */}
              {activePanel === 'notes' && (
                <div className="space-y-5">
                  {/* Add New Note input */}
                  <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/60 space-y-2.5">
                    <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
                      {locale === 'en' ? 'Add Quick Note' : 'Tambah Catatan Cepat'}
                    </h4>
                    <textarea
                      placeholder={
                        locale === 'en'
                          ? 'Write a memo or reminder note here...'
                          : 'Tulis memo atau catatan pengingat di sini...'
                      }
                      rows={3}
                      value={newNoteText}
                      aria-label={locale === 'en' ? 'Quick note' : 'Catatan cepat'}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white resize-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddNote}
                      disabled={!newNoteText.trim()}
                      className="flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-amber-800 hover:bg-amber-900 dark:bg-amber-400 dark:hover:bg-amber-300 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{locale === 'en' ? 'Save Note' : 'Simpan Catatan'}</span>
                    </button>
                  </div>

                  {/* Notes Grid */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
                      {locale === 'en' ? `Memos (${notes.length})` : `Daftar Memo (${notes.length})`}
                    </h4>
                    {notes.map((note) => (
                      <div
                        key={note.id}
                        className={`relative p-4 rounded-xl border transition-transform duration-300 ${note.color}`}
                      >
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-black/10">
                          <span className="text-[10px] font-mono opacity-75 uppercase font-semibold">{note.date}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            aria-label={locale === 'en' ? 'Delete note' : 'Hapus catatan'}
                            className="p-1 rounded text-black/60 hover:text-black hover:bg-black/5 transition-colors cursor-pointer"
                            title={locale === 'en' ? 'Delete Note' : 'Hapus Catatan'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs whitespace-pre-wrap leading-relaxed font-sans">{note.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
