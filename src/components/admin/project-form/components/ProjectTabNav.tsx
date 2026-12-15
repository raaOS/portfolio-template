// Tab bar "Ringkasan / Proses / Galeri" di `ProjectEditorPanel`.
// JSX dipindah apa adanya dari `ProjectEditorPanel.tsx`.

import { motion } from 'motion/react';
import { PROJECT_FORM_TABS } from '../projectFormConstants';
import { hasProjectFormTabErrors } from '../projectFormUtils';
import type { ProjectFormTabId } from '../types';

interface ProjectTabNavProps {
  activeTab: ProjectFormTabId;
  activeTabIndex: number;
  onTabChange: (tab: ProjectFormTabId) => void;
  errors: Record<string, string>;
  galleryItemCount: number;
}

export function ProjectTabNav({
  activeTab,
  activeTabIndex,
  onTabChange,
  errors,
  galleryItemCount,
}: ProjectTabNavProps) {
  return (
    <div className="relative rounded-t-[20px] bg-slate-50/90 px-4 pt-2 dark:bg-slate-900/40">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-0.5 bg-slate-200 dark:bg-slate-800"
      />
      <div
        data-tab-nav
        className="relative z-10 mx-auto grid h-11 w-[min(100%,560px)] min-w-0 grid-cols-3 items-end"
      >
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 z-[1] h-11 w-1/3"
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          animate={{
            x: `${activeTabIndex * 100}%`,
          }}
        >
          <svg
            className="h-full w-full"
            viewBox="0 0 180 44"
            preserveAspectRatio="none"
            overflow="visible"
          >
            <path
              className="fill-white dark:fill-slate-950"
              d="M0 47H180V43C166 43 160 39 160 27V18C160 8 152 3 140 3H40C28 3 20 8 20 18V27C20 39 14 43 0 43V47Z"
            />
            <path
              className="fill-none stroke-slate-200 dark:stroke-slate-800"
              d="M0 43C14 43 20 39 20 27V18C20 8 28 3 40 3H140C152 3 160 8 160 18V27C160 39 166 43 180 43"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </motion.div>
        {PROJECT_FORM_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const hasError = hasProjectFormTabErrors(errors, tab.id);
          const Icon = tab.Icon;
          const showGalleryCount = tab.id === 'galeri' && galleryItemCount > 0;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              onMouseDown={(event) => event.preventDefault()}
              className={`relative flex h-11 min-w-0 flex-1 cursor-pointer appearance-none items-center justify-center gap-2 border-0 bg-transparent px-3 text-xs font-extrabold tracking-normal transition-colors duration-200 ${
                isActive
                  ? 'z-20 text-slate-900 dark:text-slate-100'
                  : 'z-10 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
              aria-pressed={isActive}
            >
              <Icon
                className={`relative z-10 h-4 w-4 flex-shrink-0 ${
                  isActive ? 'text-indigo-500' : 'text-slate-400'
                }`}
                strokeWidth={2.25}
              />
              <span className="relative z-10 truncate">{tab.label}</span>
              {showGalleryCount && (
                <span
                  className={`relative z-10 flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none ${
                    isActive
                      ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-200 dark:text-indigo-700'
                      : 'bg-white/80 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {galleryItemCount}
                </span>
              )}
              {hasError && (
                <span className="absolute right-2 top-2 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
