'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Project } from '@/types/projects';
import ProjectDetailWrapper from '@/components/os/ui/ProjectDetailWrapper';
import { useModalA11y } from '../hooks/useModalA11y';

interface CanvasProjectSlideOverProps {
  project: Project | null;
  projects: Project[];
  siteId?: string;
  onClose: () => void;
}

/**
 * CanvasProjectSlideOver — Panel detail proyek yang meluncur dari kanan (Right Slide-Over Drawer).
 * Layout dan styling identik dengan jendela icon project di template macOS desktop:
 * - macOS Window Titlebar dengan traffic lights (merah, kuning, hijau)
 * - Tampilan dua kolom: Media cover + Vertical interaction bar di kiri,
 *   dan Tab ringkasan / narasi proses / galeri / komentar di kanan.
 */
export function CanvasProjectSlideOver({
  project,
  projects,
  siteId = 'default-site',
  onClose,
}: CanvasProjectSlideOverProps) {
  const { locale } = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalA11y(Boolean(project), panelRef);

  // Close on Escape key — hormati lightbox galeri di atas slide-over
  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[data-lightbox-root]')) return;
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, project]);

  return (
    <AnimatePresence>
      {project && (
        <>
          {/* Backdrop Blur Overlay (inert, tidak menambah tab stop) */}
          <motion.button
            key="project-slide-backdrop"
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm cursor-pointer border-0 p-0"
          />

          {/* Right Slide-Over Panel */}
          <motion.div
            key="project-slide-drawer"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Portfolio: ${project.title}`}
            tabIndex={-1}
            initial={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', damping: 28, stiffness: 280 }
            }
            className={`fixed top-0 right-0 bottom-0 z-50 flex flex-col bg-white dark:bg-neutral-950 border-l border-neutral-200 dark:border-neutral-800 transition-[width,max-width] duration-300 outline-none ${
              isExpanded ? 'w-full max-w-6xl' : 'w-full max-w-4xl'
            }`}
          >
            {/* macOS Window Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10 bg-gray-100/90 dark:bg-neutral-900/90 backdrop-blur-md select-none shrink-0">
              {/* macOS Traffic Light Buttons */}
              <div className="group/traffic flex items-center gap-[7px] shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={locale === 'en' ? 'Close window' : 'Tutup jendela'}
                  style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
                  className="relative p-0 m-0 border-0 rounded-full bg-[#FF5F57] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 focus-visible:ring-2 focus-visible:ring-black/60 focus-visible:ring-offset-1 shrink-0"
                >
                  <X className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={locale === 'en' ? 'Minimize window' : 'Minimalkan jendela'}
                  style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
                  className="relative p-0 m-0 border-0 rounded-full bg-[#FEBC2E] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 focus-visible:ring-2 focus-visible:ring-black/60 focus-visible:ring-offset-1 shrink-0"
                >
                  <Minus className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  aria-label={locale === 'en' ? 'Expand window' : 'Perlebar ukuran jendela'}
                  style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
                  className="relative p-0 m-0 border-0 rounded-full bg-[#28C840] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 focus-visible:ring-2 focus-visible:ring-black/60 focus-visible:ring-offset-1 shrink-0"
                >
                  <Plus className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
                </button>
                <div className="ml-2.5 flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 truncate max-w-xs sm:max-w-md">
                    Portfolio: {project.title}
                  </span>
                  {project.type && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0">
                      {project.type}
                    </span>
                  )}
                </div>
              </div>

              {/* Right Window Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  aria-label={
                    isExpanded
                      ? locale === 'en'
                        ? 'Restore window size'
                        : 'Kembalikan ukuran'
                      : locale === 'en'
                        ? 'Maximize window size'
                        : 'Maksimalkan ukuran'
                  }
                  title={
                    isExpanded
                      ? locale === 'en'
                        ? 'Restore size'
                        : 'Kembalikan Ukuran'
                      : locale === 'en'
                        ? 'Maximize size'
                        : 'Maksimalkan Ukuran'
                  }
                >
                  {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  aria-label={locale === 'en' ? 'Close window' : 'Tutup jendela'}
                  title={locale === 'en' ? 'Close (Esc)' : 'Tutup (Esc)'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* macOS Window Content (ProjectDetailWrapper / ProjectDetailTwoColumn) */}
            <div className="flex-1 overflow-hidden relative">
              <ProjectDetailWrapper
                project={project}
                projects={projects}
                siteId={siteId}
              />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
