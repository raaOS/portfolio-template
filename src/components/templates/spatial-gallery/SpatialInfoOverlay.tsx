'use client';

// ═══════════════════════════════════════════════════════════════════
// SpatialInfoOverlay — konten inti CRUD untuk template Spatial Gallery.
// Parity dengan demo macOS (2026-11-15, keputusan owner): tab bar mini
// kanan-atas membuka panel slide-over gelap dari kanan berisi About,
// Kontak (chat macOS FullPageChat), Testimoni, Skills, dan CV.
// Overlay DOM murni — TIDAK menyentuh mesin 3D SpatialScene.
//
// Isi tiap panel dipisah ke `info-panels/` (v1.3.101); JSX dipindah
// apa adanya, state tetap di komponen ini.
// ═══════════════════════════════════════════════════════════════════
import React, { useEffect, useState } from 'react';
import { Languages, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '@/contexts/LanguageContext';
import LanguageSwitch from '@/components/shared/LanguageSwitch';
import { localizeText } from '@/lib/i18n/contentLocalization';
import type { PortfolioTemplateData } from '@/types/template';
import type { SoftSkillItem } from '@/types/about';
import { AboutPanel } from './info-panels/AboutPanel';
import { ContactPanel } from './info-panels/ContactPanel';
import { TestimonialsPanel } from './info-panels/TestimonialsPanel';
import { SkillsPanel } from './info-panels/SkillsPanel';
import { CvPanel } from './info-panels/CvPanel';
import { getPanelLabels, PANEL_ICONS, type SpatialInfoPanelType } from './info-panels/spatialInfoConfig';

export type { SpatialInfoPanelType };

interface SpatialInfoOverlayProps {
  data?: PortfolioTemplateData;
}

export function SpatialInfoOverlay({ data }: SpatialInfoOverlayProps) {
  const { locale } = useLanguage();
  const [activePanel, setActivePanel] = useState<SpatialInfoPanelType | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Hormati lightbox/detail project yang mungkin terbuka di atas overlay
      if (document.querySelector('[class*="z-[100]"]')) return;
      setActivePanel(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const about = data?.about;
  const contact = data?.contact;
  const testimonials = data?.testimonials || [];
  const hardSkills = data?.hardSkills || [];
  const experiences = data?.experiences || [];

  // Normalisasi soft skills (pola InterestsTab macOS): items baru, fallback teks lama.
  const softSkills: SoftSkillItem[] =
    about?.softSkills?.items ||
    about?.softSkills?.texts?.map((text, i) => ({
      text,
      description: about?.softSkills?.descriptions?.[i] || '',
      isDraft: false,
    })) ||
    [];
  const visibleSoftSkills = softSkills.filter((item) => !item.isDraft);

  // Derive profil (pola CanvasLeftDrawer)
  const profileName = data?.site?.title || about?.hero?.title || 'Portfolio';
  const profileRole =
    about?.hero?.title && about.hero.title !== profileName
      ? about.hero.title
      : about?.professional?.motto?.badge || 'Creative Professional';
  const profileBio =
    about?.professional?.bio?.content || about?.professional?.motto?.quote || '';
  const avatarUrl =
    data?.site?.avatarUrl ||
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

  const email = contact?.info?.email || '';
  const phone = contact?.info?.phone || '';
  const address = contact?.info?.address || '';

  // Mapping kontak untuk chat macOS (pola ContactWindow OS) — pesan visitor
  // dikirim via /api/chat/send dan masuk sistem chat admin.
  const chatContactInfo = {
    email: contact?.info?.email,
    socialMedia: contact?.info?.socialMedia,
    headline: localizeText(contact?.content?.headline, locale),
    subtext: localizeText(contact?.content?.subtext, locale),
  };

  const panelLabels = getPanelLabels(locale);

  const copyEmail = () => {
    if (navigator.clipboard && email) {
      navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  return (
    <>
      {/* Tab bar mini kanan-atas (floating) */}
      <nav
        data-testid="spatial-info-tabbar"
        aria-label={locale === 'en' ? 'Portfolio information menu' : 'Menu informasi portofolio'}
        className="fixed top-4 right-4 z-40 flex items-center gap-1 rounded-full border border-white/15 bg-neutral-900/80 p-1.5 backdrop-blur-md select-none"
      >
        {(Object.keys(PANEL_ICONS) as SpatialInfoPanelType[]).map((panel) => (
          <button
            key={panel}
            type="button"
            onClick={() => setActivePanel((prev) => (prev === panel ? null : panel))}
            aria-label={panelLabels[panel].title}
            aria-pressed={activePanel === panel}
            title={panelLabels[panel].title}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
              activePanel === panel
                ? 'bg-white/20 text-white'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            {PANEL_ICONS[panel]}
          </button>
        ))}
        <div className="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />
        <div className="flex items-center gap-1.5 pr-1 pl-0.5 text-white/70">
          <Languages className="h-3.5 w-3.5" />
          <LanguageSwitch />
        </div>
      </nav>

      {/* Panel slide-over gelap dari kanan (pola CanvasProjectSlideOver) */}
      <AnimatePresence>
        {activePanel && (
          <>
            <motion.div
              key="spatial-info-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setActivePanel(null)}
              className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs cursor-pointer"
              aria-hidden="true"
            />
            <motion.aside
              key="spatial-info-panel"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-md sm:max-w-lg flex-col border-l border-white/10 bg-neutral-950/95 text-neutral-100 backdrop-blur-2xl select-text"
              role="dialog"
              aria-modal="true"
              aria-label={panelLabels[activePanel].title}
            >
              {/* Header jendela */}
              <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-white/5 px-4 py-3 backdrop-blur-md select-none">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-white/80">{PANEL_ICONS[activePanel]}</span>
                    <span className="truncate text-xs font-semibold">
                      {panelLabels[activePanel].title}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] font-mono text-white/40">
                    {panelLabels[activePanel].subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
                  aria-label={locale === 'en' ? 'Close panel' : 'Tutup panel'}
                  className="rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Isi panel */}
              <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
                {activePanel === 'about' && (
                  <AboutPanel
                    locale={locale}
                    profileName={profileName}
                    profileRole={profileRole}
                    profileBio={profileBio}
                    avatarUrl={avatarUrl}
                    isAvailable={isAvailable}
                    availabilityText={availabilityText}
                  />
                )}

                {activePanel === 'contact' && (
                  <ContactPanel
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

                {activePanel === 'testimonials' && (
                  <TestimonialsPanel testimonials={testimonials} />
                )}

                {activePanel === 'skills' && (
                  <SkillsPanel
                    locale={locale}
                    hardSkills={hardSkills}
                    visibleSoftSkills={visibleSoftSkills}
                  />
                )}

                {activePanel === 'cv' && (
                  <CvPanel locale={locale} experiences={experiences} />
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

export default SpatialInfoOverlay;
