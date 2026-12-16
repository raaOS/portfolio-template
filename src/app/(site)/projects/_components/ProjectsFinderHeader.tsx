'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTransitionRouter } from 'next-view-transitions';
import { Grid, Filter, Search as SearchIcon, X, Check, Box } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { saveProjectsViewMode } from '@/lib/projectsViewMode';
import { useDictionary } from '@/contexts/LanguageContext';
import { buildTenantProjectsHref } from '@/lib/routing/tenantRoutes';

import { Label } from '@/types/labels';

interface ProjectsFinderHeaderProps {
  itemCount: number;
  labels?: Label[];
}

export default function ProjectsFinderHeader({
  itemCount: _itemCount,
  labels = [],
}: ProjectsFinderHeaderProps) {
  const t = useDictionary();
  const router = useRouter();
  // Router khusus untuk transisi visual saat ganti mode grid ↔ 3D canvas
  const vtRouter = useTransitionRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  // FIX: Remove useTransition - not needed for simple router.push
  const [isNavigating, setIsNavigating] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const rawView = searchParams?.get('view');
  const currentView = rawView === '3d' ? '3d' : 'grid';
  const currentTag = searchParams?.get('tag') || '';
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [hoveredTag, setHoveredTag] = useState(currentTag);
  const prefersReducedMotion = useReducedMotion();
  const filterRef = useRef<HTMLDivElement>(null);

  // Add "All" option to labels
  const allCategories = [{ name: t.projects.allWorks, slug: '' }, ...labels];

  useEffect(() => {
    const query = searchParams?.get('q') || '';
    const frame = requestAnimationFrame(() => {
      setSearchQuery(query);
      setIsMounted(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [searchParams]);

  // Persist mode terakhir agar tombol "Back to Projects" di halaman detail
  // bisa kembali ke mode yang sama (grid atau 3D canvas).
  useEffect(() => {
    saveProjectsViewMode(currentView);
  }, [currentView]);

  // Close filter when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounce search update to URL
  useEffect(() => {
    const timer = setTimeout(() => {
      const currentQ = searchParams?.get('q') || '';
      // Skip push if nothing actually changed (prevents init re-render)
      if (searchQuery === currentQ) return;

      const params = new URLSearchParams(searchParams?.toString());
      if (searchQuery) {
        params.set('q', searchQuery);
      } else {
        params.delete('q');
      }
      // FIX: Direct router.push without startTransition
      setIsNavigating(true);
      router.push(buildTenantProjectsHref(pathname, params.toString()), { scroll: false });
      // Reset navigating state after a short delay
      setTimeout(() => setIsNavigating(false), 300);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, router, searchParams, pathname]);

  const handleViewChange = (view: 'grid' | '3d') => {
    if (view === currentView) return;
    const params = new URLSearchParams(searchParams?.toString());
    params.set('view', view);
    // Pakai vtRouter biar ganti mode grid <-> 3D canvas dapat slide animation
    setIsNavigating(true);
    vtRouter.push(buildTenantProjectsHref(pathname, params.toString()), { scroll: false });
    setTimeout(() => setIsNavigating(false), 300);
  };

  const handleTagChange = (tag: string) => {
    const params = new URLSearchParams(searchParams?.toString());
    if (tag) {
      params.set('tag', tag);
    } else {
      params.delete('tag');
    }
    setIsFilterOpen(false);
    // FIX: Direct router.push without startTransition
    setIsNavigating(true);
    router.push(buildTenantProjectsHref(pathname, params.toString()), { scroll: false });
    setTimeout(() => setIsNavigating(false), 300);
  };

  const handleClear = () => {
    setSearchQuery('');
  };

  return (
    <div className="relative z-50 mt-8 flex flex-col items-center justify-between gap-4 px-4 py-4 sm:flex-row sm:px-8">


      {/* Search Input Integrated into Header */}
      <div
        className={`relative order-3 mx-auto w-full max-w-md transition-opacity duration-200 sm:order-2 sm:mx-0 ${isNavigating ? 'opacity-70' : 'opacity-100'}`}
      >
        <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={searchQuery} aria-label="Cari proyek"
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.projects.searchPlaceholder}
          className="w-full rounded-md border border-gray-300 bg-gray-200/50 py-2 pl-10 pr-9 text-sm text-gray-900 transition duration-200 focus:border-blue-500/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-800/50 dark:text-gray-100 dark:focus:bg-neutral-900"
        />
        {isMounted && searchQuery && (
          <button
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 transition-colors hover:bg-red-50 dark:hover:bg-red-900/20"
            aria-label="Clear search"
          >
            <X className="h-4 w-4 text-red-500" />
          </button>
        )}
      </div>

      {/* View Mode & Filter Buttons */}
      <div className="order-2 flex w-full items-center justify-between gap-2 sm:order-3 sm:w-auto sm:justify-end">
        {!isMounted ? (
          <div className="flex items-center gap-1" aria-hidden="true">
            <div className="h-7 w-7 p-1.5" />
            <div className="h-7 w-7 p-1.5" />
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleViewChange('grid')}
              className={`p-1 transition duration-200 ${currentView === 'grid' ? 'scale-110 text-emerald-500 drop-shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'}`}
              title={t.projects.gridView}
              aria-label={t.projects.gridView}
              aria-pressed={currentView === 'grid'}
            >
              <Grid size={18} />
            </button>
            <button
              onClick={() => handleViewChange('3d')}
              className={`p-1 transition duration-200 ${currentView === '3d' ? 'scale-110 text-blue-500 drop-shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'}`}
              title={t.projects.view3d}
              aria-label={t.projects.view3d}
              aria-pressed={currentView === '3d'}
            >
              <Box size={18} />
            </button>
          </div>
        )}

        {/* Filter Dropdown */}
        <div className="relative" ref={filterRef}>
          <button
            type="button"
            onClick={() => {
              if (!isFilterOpen) setHoveredTag(currentTag);
              setIsFilterOpen(!isFilterOpen);
            }}
            className={`flex items-center gap-2 rounded-md border px-4 py-2 text-[10px] font-black uppercase leading-none tracking-widest transition ${currentTag ? 'border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]' : 'border-black/15 bg-white text-[#0D0D10] hover:border-[#0D0D10] dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800'}`}
            aria-expanded={isFilterOpen}
            aria-haspopup="listbox"
          >
            <Filter size={12} />{' '}
            {currentTag
              ? allCategories.find((c) => c.slug === currentTag)?.name
              : t.projects.filter}
          </button>

          <AnimatePresence>
            {isFilterOpen ? (
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.985 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.17, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 z-[100] mt-2 w-52 overflow-hidden rounded-lg border-[1.5px] border-[#0D0D10] bg-white p-1 dark:border-neutral-700 dark:bg-neutral-900"
                role="listbox"
                aria-label="Filter categories"
              >
                <LayoutGroup id="projects-finder-filter">
                  {allCategories.map((cat) => {
                    const isSelected = currentTag === cat.slug;
                    const isHovered = hoveredTag === cat.slug;
                    return (
                      <button
                        key={cat.slug || 'all'}
                        type="button"
                        onMouseEnter={() => setHoveredTag(cat.slug)}
                        onClick={() => handleTagChange(cat.slug)}
                        className={`relative flex min-h-0 w-full items-center justify-between rounded-[6px] px-3 py-2 text-left text-xs transition-colors ${
                          isHovered || isSelected
                            ? 'font-semibold text-[#0D0D10]'
                            : 'text-[#2E2E35] dark:text-gray-300'
                        }`}
                        role="option"
                        aria-selected={isSelected}
                      >
                        {isHovered ? (
                          <motion.span
                            layoutId="projects-filter-pill"
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-[6px] border border-[#0D0D10] bg-[#CDF22B]"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 520, damping: 38, mass: 0.55 }
                            }
                          />
                        ) : null}
                        <span className="relative z-10 truncate">{cat.name}</span>
                        {isSelected ? (
                          <Check size={13} className="relative z-10 shrink-0 text-[#0D0D10]" />
                        ) : null}
                      </button>
                    );
                  })}
                </LayoutGroup>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
