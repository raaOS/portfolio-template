'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  User,
  MessageCircle,
  LayoutGrid,
  Mail,
  StickyNote,
  type LucideIcon,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CanvasLeftPanelType } from './CanvasLeftDrawer';

interface CanvasDockProps {
  activeLeftPanel: CanvasLeftPanelType | null;
  onSelectLeftPanel: (panel: CanvasLeftPanelType) => void;
  onProjectClick: () => void;
}

interface DockItemDef {
  id: string;
  label: string;
  Icon: LucideIcon;
  onClick: () => void;
  isActive?: boolean;
}

/**
 * CanvasDock — Dock ikon bergaya macOS di bagian bawah layar.
 * Label hanya muncul sebagai tooltip saat hover/focus; nama aksesibel tetap
 * tersedia lewat aria-label sehingga keyboard dan pembaca layar tidak butuh hover.
 */
export function CanvasDock({
  activeLeftPanel,
  onSelectLeftPanel,
  onProjectClick,
}: CanvasDockProps) {
  const { locale } = useLanguage();

  const items: DockItemDef[] = [
    {
      id: 'about',
      label: 'About Me',
      Icon: User,
      onClick: () => onSelectLeftPanel('about'),
      isActive: activeLeftPanel === 'about',
    },
    {
      id: 'wa',
      label: 'WA',
      Icon: MessageCircle,
      onClick: () => onSelectLeftPanel('wa'),
      isActive: activeLeftPanel === 'wa',
    },
    {
      id: 'project',
      label: locale === 'en' ? 'Projects' : 'Project',
      Icon: LayoutGrid,
      onClick: onProjectClick,
      isActive: false,
    },
    {
      id: 'contact',
      label: locale === 'en' ? 'Contact Me' : 'Hubungi Saya',
      Icon: Mail,
      onClick: () => onSelectLeftPanel('contact'),
      isActive: activeLeftPanel === 'contact',
    },
    {
      id: 'notes',
      label: locale === 'en' ? 'Notes' : 'Noted',
      Icon: StickyNote,
      onClick: () => onSelectLeftPanel('notes'),
      isActive: activeLeftPanel === 'notes',
    },
  ];

  return (
    <nav
      aria-label="Interactive macOS Dock"
      className="fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-neutral-200/80 bg-white/90 p-1.5 backdrop-blur-2xl select-none dark:border-neutral-800/80 dark:bg-neutral-900/90"
    >
      {items.map((item) => (
        <motion.button
          key={item.id}
          type="button"
          onClick={item.onClick}
          whileTap={{ scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          aria-label={item.label}
          aria-pressed={item.isActive}
          className={`group relative flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-900 ${
            item.isActive
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white'
          }`}
        >
          <item.Icon className="h-[18px] w-[18px]" aria-hidden="true" />

          {item.isActive && (
            <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-white dark:bg-neutral-950" />
          )}

          <span
            role="tooltip"
            className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-neutral-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-white dark:text-neutral-950"
          >
            {item.label}
          </span>
        </motion.button>
      ))}
    </nav>
  );
}
