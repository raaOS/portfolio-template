'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { localizeText, localizeWorkflowSteps } from '@/lib/i18n/contentLocalization';
import { resolveCanvasCenterpieceData } from '@/lib/infinite-canvas/layout';
import { isVideoSource } from '@/lib/mediaPreview';
import type { AboutData, SoftSkillItem } from '@/types/about';
import type { HardSkill } from '@/types/hardSkill';
import type { WorkExperience } from '@/types/experience';
import type { ContactData } from '@/types/contact';
import type { SiteProfileHeader } from '@/types/template';
import { CardAttachment } from './CardAttachment';
import { useModalA11y } from '../hooks/useModalA11y';
import { resolveAboutPhotoGallery } from '@/constants/photoGallery';
import { AboutPhotoGallery } from '@/components/shared/AboutPhotoGallery';

type AboutTabKey = 'about' | 'skills' | 'experience' | 'philosophy' | 'gallery';

interface CanvasAboutModalProps {
  open: boolean;
  onClose: () => void;
  about?: AboutData;
  hardSkills?: HardSkill[];
  experiences?: WorkExperience[];
  contact?: ContactData;
  site?: SiteProfileHeader;
  locale?: 'id' | 'en';
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'P'
  );
}

function resolveAvatarUrl(site?: SiteProfileHeader, about?: AboutData): string | undefined {
  if (about?.hero?.avatarUrl !== undefined) {
    return about.hero.avatarUrl.trim() || undefined;
  }
  if (site?.avatarUrl) return site.avatarUrl;
  const first = about?.hero?.backgroundTrail?.[0];
  if (!first) return undefined;
  return typeof first === 'string' ? first : first.src;
}

/**
 * CanvasAboutModal — pop-up kartu profil editorial yang terbuka saat struk di tengah
 * kanvas diklik. Menampilkan ringkasan identitas + Polaroid berpenjepit paperclip di atas,
 * dan seluruh isi About Me dalam tab ringkas agar pas di layar tanpa scroll panjang.
 */
export function CanvasAboutModal({
  open,
  onClose,
  about,
  hardSkills = [],
  experiences = [],
  contact,
  site,
  locale = 'id',
}: CanvasAboutModalProps) {
  const isEnglish = locale === 'en';
  const baseId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [requestedTab, setRequestedTab] = useState<AboutTabKey>('about');

  useModalA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const centerpiece = resolveCanvasCenterpieceData({
    siteTitle: about?.hero?.name?.trim() || site?.title,
    heroTitle: about?.hero?.role?.trim() || about?.hero?.title,
    mottoBadge: about?.professional?.motto?.badge,
    availabilityStatus: about?.hero?.availability?.status,
    availabilityText: localizeText(about?.hero?.availability?.text, locale),
    hardSkills,
    projectCount: 0,
    cardCount: 1,
    email: contact?.info?.email,
    location: contact?.info?.address,
    locale,
  });

  const profileName = centerpiece.name;
  const mottoBadge = localizeText(about?.professional?.motto?.badge, locale);
  const normalizedBadge = mottoBadge.trim().toLowerCase();
  const isGenericBadge =
    !normalizedBadge || normalizedBadge === 'motto kerja' || normalizedBadge === 'work motto';
  const profileRole =
    centerpiece.role ||
    (!isGenericBadge ? mottoBadge : undefined) ||
    (isEnglish ? 'Creative Professional' : 'Profesional Kreatif');

  const mottoQuote = localizeText(about?.professional?.motto?.quote, locale);
  const profileBio =
    localizeText(about?.professional?.bio?.content, locale) || mottoQuote;

  const avatarUrl = resolveAvatarUrl(site, about);
  const initials = getInitials(profileName);

  const activeHardSkills = hardSkills.filter((skill) => skill.isActive !== false);

  const softSkillsRaw: SoftSkillItem[] =
    about?.softSkills?.items ||
    about?.softSkills?.texts?.map((text, index) => ({
      text,
      description: about?.softSkills?.descriptions?.[index] || '',
      isDraft: false,
    })) ||
    [];
  const visibleSoftSkills = softSkillsRaw.filter((item) => !item.isDraft);

  const philosophy = about?.designPhilosophy;
  const philosophySteps =
    philosophy?.enabled !== false && philosophy?.workflowSteps
      ? localizeWorkflowSteps(philosophy.workflowSteps, locale)
      : [];

  const highlightTags =
    activeHardSkills.length > 0
      ? activeHardSkills.slice(0, 4).map((skill) => skill.name)
      : visibleSoftSkills.slice(0, 4).map((item) => localizeText(item.text, locale));
  const circledIndex = highlightTags.length > 1 ? highlightTags.length - 1 : 0;

  const contactItems = [
    contact?.info?.address,
    contact?.info?.email,
    contact?.info?.phone,
  ].filter((item): item is string => Boolean(item && item.trim()));

  const visibleExperiences = experiences.filter((exp) => exp.isActive !== false);
  const resolvedGallery = resolveAboutPhotoGallery(about?.photoGallery);
  const activeGalleryPhotos = resolvedGallery.photos.filter(
    (p) => p.isActive !== false && Boolean(p.url?.trim())
  );
  const showGallery = resolvedGallery.enabled !== false && activeGalleryPhotos.length > 0;

  const tabs: Array<{ key: AboutTabKey; label: string }> = [
    ...(profileBio || contactItems.length > 0
      ? [{ key: 'about' as const, label: isEnglish ? 'About' : 'Tentang' }]
      : []),
    ...(activeHardSkills.length > 0 || visibleSoftSkills.length > 0
      ? [{ key: 'skills' as const, label: isEnglish ? 'Skills' : 'Keahlian' }]
      : []),
    ...(visibleExperiences.length > 0
      ? [{ key: 'experience' as const, label: isEnglish ? 'Experience' : 'Pengalaman' }]
      : []),
    ...(mottoQuote || philosophySteps.length > 0
      ? [{ key: 'philosophy' as const, label: isEnglish ? 'Philosophy' : 'Filosofi' }]
      : []),
    ...(showGallery
      ? [{ key: 'gallery' as const, label: isEnglish ? 'Gallery' : 'Galeri Foto' }]
      : []),
  ];

  const activeTab: AboutTabKey = tabs.some((t) => t.key === requestedTab)
    ? requestedTab
    : tabs[0]?.key ?? 'about';
  const activeTabIndex = Math.max(
    0,
    tabs.findIndex((t) => t.key === activeTab)
  );

  const handleTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (tabs.length < 2) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setRequestedTab(tabs[(index + 1) % tabs.length].key);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setRequestedTab(tabs[(index - 1 + tabs.length) % tabs.length].key);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-3 pb-3 pt-14 sm:px-4 sm:pb-4 sm:pt-14"
          onWheel={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <motion.button
            key="about-modal-backdrop"
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            onClick={onClose}
            className="fixed inset-0 cursor-pointer border-0 bg-black/50 p-0 backdrop-blur-sm"
          />

          <motion.div
            key="about-modal-card"
            ref={dialogRef}
            data-testid="canvas-about-modal"
            role="dialog"
            aria-modal="true"
            aria-label={isEnglish ? `About ${profileName}` : `Tentang ${profileName}`}
            tabIndex={-1}
            data-lenis-prevent
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={
              reducedMotion
                ? { duration: 0.05 }
                : { type: 'spring', damping: 28, stiffness: 320 }
            }
            className="relative z-10 flex aspect-[4/5] w-[min(94vw,calc(95dvh*0.8),56rem)] flex-col rounded-[2px] border border-[#1c1a17]/15 bg-[#faf7ef] text-[#1c1a17] shadow-[0_28px_60px_-16px_rgba(0,0,0,0.45)] outline-none select-text"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={isEnglish ? 'Close profile popup' : 'Tutup pop-up profil'}
              className="absolute -top-11 right-0 z-30 flex h-9 w-9 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#1c1a17]/80 text-[#faf7ef] backdrop-blur-sm transition-colors hover:bg-[#1c1a17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4 sm:p-6">
              {/* Header: Wordmark + Tabel Identitas di kiri, Polaroid + Paperclip di kanan */}
              <div className="grid shrink-0 grid-cols-[1fr_6.5rem] items-start gap-3 sm:grid-cols-[1fr_10rem] sm:gap-5">
                <div>
                  <div>
                    <p className="font-serif text-2xl font-semibold lowercase leading-none tracking-[-0.03em] text-[#15130f] sm:text-4xl">
                      {profileName}
                    </p>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#1c1a17]/65 sm:text-[10px] sm:tracking-[0.22em]">
                      {mottoBadge && mottoBadge.toLowerCase() !== profileRole.toLowerCase()
                        ? mottoBadge
                        : 'Portfolio'}
                    </p>
                    <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/80 sm:mt-3 sm:text-[11px] sm:tracking-[0.16em]">
                      {isEnglish ? 'Meet the Creator · About Me' : 'Profil · Tentang Saya'}
                    </p>
                  </div>

                  <dl className="mt-2.5 divide-y divide-[#1c1a17]/35 border border-[#1c1a17]/35 sm:mt-3">
                    <div className="px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <dt className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#1c1a17]/60 sm:text-[9px]">
                        {isEnglish ? 'Name:' : 'Nama:'}
                      </dt>
                      <dd className="mt-0.5 truncate text-xs font-medium text-[#15130f] sm:text-sm">
                        {profileName}
                      </dd>
                    </div>

                    <div className="px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <dt className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#1c1a17]/60 sm:text-[9px]">
                        {isEnglish ? 'Role:' : 'Peran:'}
                      </dt>
                      <dd className="mt-0.5 truncate text-xs font-medium text-[#15130f] sm:text-sm">
                        {profileRole}
                      </dd>
                    </div>

                    <div className="px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <dt className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#1c1a17]/60 sm:text-[9px]">
                        Status:
                      </dt>
                      <dd className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-[#15130f] sm:text-sm">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${centerpiece.isAvailable ? 'bg-emerald-600' : 'bg-amber-600'
                            }`}
                        />
                        <span className="truncate">{centerpiece.availabilityText}</span>
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Polaroid Foto + Paperclip */}
                <div className="relative mt-5 w-full shrink-0 rotate-[2.5deg] bg-white p-1.5 pb-3 shadow-[0_12px_26px_-10px_rgba(28,26,23,0.35)] ring-1 ring-black/10 sm:mt-1 sm:p-2 sm:pb-4">
                  <CardAttachment variant="paperclip" side="right" />
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#e8e2d5]">
                    {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                      isVideoSource(avatarUrl) ? (
                        <video
                          key={avatarUrl}
                          src={avatarUrl}
                          muted
                          loop
                          playsInline
                          autoPlay
                          aria-label={profileName}
                          className="h-full w-full object-cover"
                          onError={() => setFailedAvatarUrl(avatarUrl)}
                        />
                      ) : (
                        <img
                          key={avatarUrl}
                          src={avatarUrl}
                          alt={profileName}
                          className="h-full w-full object-cover"
                          onError={() => setFailedAvatarUrl(avatarUrl)}
                        />
                      )
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#1c1a17]/60">
                        <span className="font-serif text-3xl font-semibold tracking-tight">
                          {initials}
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-[0.16em]">
                          {profileName}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Baris Sorotan dengan Lingkaran Tangan */}
              {highlightTags.length > 0 && (
                <div className="mt-3.5 flex shrink-0 flex-wrap items-center justify-around gap-x-4 gap-y-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1c1a17]/85 sm:mt-4 sm:text-[11px]">
                  {highlightTags.map((tag, index) => {
                    const isCircled = index === circledIndex;
                    return (
                      <span
                        key={`${tag}-${index}`}
                        className="relative inline-flex items-center justify-center px-3 py-1"
                      >
                        {tag}
                        {isCircled && (
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 120 44"
                            preserveAspectRatio="none"
                            className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 h-[calc(100%+8px)] w-[calc(100%+12px)] text-[#1c1a17]/80"
                            fill="none"
                          >
                            <path
                              d="M12 22 C8 8, 42 3, 72 5 C106 7, 117 17, 112 27 C106 38, 68 41, 34 38 C9 36, 4 24, 15 15"
                              stroke="currentColor"
                              strokeWidth="1.35"
                              strokeLinecap="round"
                            />
                          </svg>
                        )}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Tab Bar + Panel Isi About Me (ukuran kartu tetap 4:5 tanpa scrollbar) */}
              {tabs.length > 0 && (
                <div className="mt-3.5 flex min-h-0 flex-1 flex-col border border-[#1c1a17]/35 sm:mt-4">
                  <div
                    role="tablist"
                    aria-label={isEnglish ? 'About Me sections' : 'Bagian Tentang Saya'}
                    style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
                    className="relative grid shrink-0 border-b border-[#1c1a17]/35 bg-[#f2ede0]/70"
                  >
                    <span
                      aria-hidden="true"
                      data-testid="about-tab-slider"
                      style={{
                        width: `${100 / tabs.length}%`,
                        transform: `translateX(${activeTabIndex * 100}%)`,
                      }}
                      className="pointer-events-none absolute inset-y-0 left-0 bg-[#1c1a17] transition-transform duration-200 ease-out motion-reduce:transition-none"
                    />
                    {tabs.map((tab, index) => {
                      const selected = activeTab === tab.key;
                      return (
                        <button
                          key={tab.key}
                          id={`${baseId}-tab-${tab.key}`}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          aria-controls={`${baseId}-panel-${tab.key}`}
                          onClick={() => setRequestedTab(tab.key)}
                          onKeyDown={(event) => handleTabKeyDown(event, index)}
                          className={`relative z-10 min-h-[36px] min-w-0 cursor-pointer border-r border-[#1c1a17]/20 px-1.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors duration-200 last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1c1a17] sm:px-3 sm:text-[10px] sm:tracking-[0.12em] ${selected
                            ? 'font-semibold text-[#faf7ef]'
                            : 'text-[#1c1a17]/75 hover:bg-[#1c1a17]/5 hover:text-[#15130f]'
                            }`}
                        >
                          <span className="block truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    id={`${baseId}-panel-${activeTab}`}
                    role="tabpanel"
                    aria-labelledby={`${baseId}-tab-${activeTab}`}
                    data-lenis-prevent
                    className="min-h-0 flex-1 divide-y divide-[#1c1a17]/30 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {activeTab === 'about' && (
                      <>
                        {profileBio && (
                          <div className="px-3.5 py-3">
                            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
                              {isEnglish ? 'About Me:' : 'Tentang Saya:'}
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#15130f]">
                              {profileBio}
                            </p>
                          </div>
                        )}
                        {mottoQuote && mottoQuote !== profileBio && (
                          <div className="px-3.5 py-3">
                            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
                              Motto:
                            </p>
                            <p className="mt-1 text-sm italic leading-relaxed text-[#1c1a17]/85">
                              “{mottoQuote}”
                            </p>
                          </div>
                        )}
                        {contactItems.length > 0 && (
                          <div className="px-3.5 py-3">
                            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
                              {isEnglish ? 'Location & Contact:' : 'Lokasi & Kontak:'}
                            </p>
                            <p className="mt-1 break-words text-sm leading-relaxed text-[#15130f]">
                              {contactItems.join(' · ')}
                            </p>
                          </div>
                        )}
                      </>
                    )}

                    {activeTab === 'skills' && (
                      <>
                        {activeHardSkills.length > 0 && (
                          <div className="px-3.5 py-3">
                            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
                              {isEnglish ? 'Skills & Technology:' : 'Keahlian & Teknologi:'}
                            </p>
                            <p className="mt-1.5 text-sm leading-relaxed text-[#15130f]">
                              {activeHardSkills
                                .map((skill) =>
                                  skill.level ? `${skill.name} (${skill.level})` : skill.name
                                )
                                .join(' · ')}
                            </p>
                          </div>
                        )}
                        {visibleSoftSkills.length > 0 && (
                          <div className="px-3.5 py-2.5">
                            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
                              {isEnglish ? 'Interpersonal Skills:' : 'Keahlian Interpersonal:'}
                            </p>
                            <div
                              className={`mt-1.5 grid gap-x-4 gap-y-1.5 text-[13px] leading-snug text-[#15130f] ${visibleSoftSkills.length > 2 ? 'sm:grid-cols-2' : ''
                                }`}
                            >
                              {visibleSoftSkills.map((item, index) => {
                                const title = localizeText(item.text, locale);
                                const desc = localizeText(item.description, locale);
                                return (
                                  <p key={`${title}-${index}`}>
                                    <span className="font-medium">{title}</span>
                                    {desc ? ` — ${desc}` : ''}
                                  </p>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {activeTab === 'experience' && (
                      <div className="divide-y divide-[#1c1a17]/20">
                        {visibleExperiences.map((exp, index) => (
                          <div key={exp.id || index} className="flex items-start gap-3 px-3.5 py-3">
                            {exp.imageUrl?.trim() && (
                              <img
                                src={exp.imageUrl}
                                alt={exp.company}
                                className="mt-0.5 h-8 w-8 shrink-0 rounded-md border border-[#1c1a17]/15 bg-white object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-[#15130f]">
                                {exp.position} · {exp.company}{' '}
                                {exp.year && (
                                  <span className="font-mono text-[11px] text-[#1c1a17]/65">
                                    ({exp.year})
                                  </span>
                                )}
                              </p>
                              {exp.description && exp.description.length > 0 && (
                                <p className="mt-1 text-xs leading-relaxed text-[#1c1a17]/80">
                                  {Array.isArray(exp.description)
                                    ? exp.description.join(' ')
                                    : exp.description}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeTab === 'philosophy' && (
                      <div className="px-3.5 py-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
                          {localizeText(philosophy?.heading, locale) ||
                            (isEnglish ? 'Design Philosophy' : 'Filosofi Desain')}
                        </p>
                        {mottoQuote && (
                          <p className="mt-1 text-sm italic leading-relaxed text-[#1c1a17]/85">
                            “{mottoQuote}”
                          </p>
                        )}
                        {philosophy?.subheading && (
                          <p className="mt-1.5 text-xs font-medium text-[#1c1a17]/70">
                            {localizeText(philosophy.subheading, locale)}
                          </p>
                        )}
                        {philosophySteps.length > 0 && (
                          <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#1c1a17]/85">
                            {philosophySteps.map((step, index) => (
                              <li key={step.id || index}>
                                <span className="font-mono font-semibold">
                                  {step.number || String(index + 1).padStart(2, '0')}.
                                </span>{' '}
                                <span className="font-medium text-[#15130f]">{step.title}</span>
                                {step.description ? ` — ${step.description}` : ''}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}

                    {activeTab === 'gallery' && showGallery && (
                      <div className="px-3.5 py-3">
                        <AboutPhotoGallery
                          photos={activeGalleryPhotos}
                          theme="editorial"
                          columns={2}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default CanvasAboutModal;
