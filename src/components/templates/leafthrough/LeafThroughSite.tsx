'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, FileText, List, X } from 'lucide-react';
import {
  LeafThrough,
  type LeafThroughHandle,
  type PageChangeDetail,
} from 'leafthrough/react';
import { buildMagazineContactBinding, buildMagazineProjectMap } from '@/lib/magazine/bindings';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import {
  buildDocumentTranscripts,
  buildHotspotSpecs,
  buildSectionAnchors,
  hitTestHotspot,
  projectHotspotsToSpread,
  type RenderedHotspot,
} from '@/lib/magazine/transcript';
import type { AboutData } from '@/types/about';
import type { ContactData } from '@/types/contact';
import {
  MAGAZINE_PAGE_ASPECT,
  type MagazineBlockAction,
  type MagazineDoc,
  type MagazineSection,
} from '@/types/magazine';
import type { Project } from '@/types/projects';
import MagazineDocument from './MagazineDocument';
import WorkDrawer from './WorkDrawer';
import { useSheetCanvases } from './useSheetCanvases';
import './leafthrough.css';

const SECTION_NAV_ITEMS: Array<{ key: MagazineSection; label: string }> = [
  { key: 'about', label: 'Tentang' },
  { key: 'work', label: 'Karya' },
  { key: 'experience', label: 'Pengalaman' },
  { key: 'contact', label: 'Kontak' },
];

const CLICK_DRAG_THRESHOLD_PX = 6;
const pad = (value: number) => String(value).padStart(2, '0');

export interface LeafThroughSiteProps {
  doc: MagazineDoc | null;
  siteName?: string;
  projects: Project[];
  about?: AboutData | null;
  contact?: ContactData | null;
}

function buildEmptyMagazineDoc(siteName: string): MagazineDoc {
  const base = createScaffoldDoc({ siteName });
  return {
    ...base,
    pages: base.pages.map((page, idx) =>
      idx === 0
        ? {
            ...page,
            blocks: page.blocks.map((block) =>
              block.id === 'block-cover-subtitle'
                ? { ...block, content: { text: 'Majalah belum disusun.' } }
                : block
            ),
          }
        : page
    ),
  };
}

export default function LeafThroughSite({
  doc,
  siteName = 'Portfolio',
  projects,
  about,
  contact,
}: LeafThroughSiteProps) {
  const readerRef = useRef<LeafThroughHandle>(null);
  const sheetsRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const settleGenerationRef = useRef(0);

  const activeDoc = useMemo(
    () => doc ?? buildEmptyMagazineDoc(siteName),
    [doc, siteName]
  );

  const projectMap = useMemo(() => buildMagazineProjectMap(projects), [projects]);
  const contactBinding = useMemo(
    () => buildMagazineContactBinding(about, contact),
    [about, contact]
  );

  const transcripts = useMemo(
    () => buildDocumentTranscripts(activeDoc, projectMap, contactBinding),
    [activeDoc, contactBinding, projectMap]
  );
  const anchors = useMemo(() => buildSectionAnchors(activeDoc), [activeDoc]);
  const specsByPage = useMemo(
    () => buildHotspotSpecs(activeDoc, projectMap),
    [activeDoc, projectMap]
  );

  const revisionKey = useMemo(
    () => `${activeDoc.pages.length}:${activeDoc.pages.map((p) => `${p.id}:${p.blocks.length}`).join('|')}`,
    [activeDoc.pages]
  );

  const { pageUrls, progress } = useSheetCanvases(
    sheetsRef,
    activeDoc.pages.length,
    revisionKey,
    true
  );

  const [view, setView] = useState({
    page: 0,
    pages: [] as number[],
    count: activeDoc.pages.length,
  });
  const [hotspots, setHotspots] = useState<RenderedHotspot[]>([]);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [activeWorkId, setActiveWorkId] = useState<string | null>(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [readerTextOpen, setReaderTextOpen] = useState(false);

  const ready =
    activeDoc.pages.length > 0 && pageUrls.length === activeDoc.pages.length;

  const readerPages = useMemo(
    () =>
      pageUrls.map((src, index) => ({
        src,
        alt: transcripts[index]?.alt || `Halaman ${index + 1}`,
        text: transcripts[index]?.plainText || '',
      })),
    [pageUrls, transcripts]
  );

  const measureHotspots = useCallback(() => {
    const wrap = wrapRef.current;
    const instance = readerRef.current?.instance;
    const hitArea = wrap?.querySelector<HTMLElement>('[data-leafthrough-hit-area]');
    if (!wrap || !instance || !hitArea || instance.turning || instance.layout !== 'spread') {
      setHotspots([]);
      setHoveredKey(null);
      return;
    }

    const wrapRect = wrap.getBoundingClientRect();
    const hitRect = hitArea.getBoundingClientRect();
    const next = projectHotspotsToSpread({
      visiblePages: instance.visiblePages,
      specsByPage,
      hitRect,
      wrapRect,
    });
    setHotspots(next);
  }, [specsByPage]);

  const settleHotspots = useCallback(() => {
    settleGenerationRef.current += 1;
    const generation = settleGenerationRef.current;
    let attempts = 0;

    const tick = () => {
      if (settleGenerationRef.current !== generation) return;
      attempts += 1;

      const instance = readerRef.current?.instance;
      const hitArea = wrapRef.current?.querySelector<HTMLElement>('[data-leafthrough-hit-area]');
      if (instance && !instance.turning && hitArea) {
        measureHotspots();
        return;
      }
      if (attempts < 45) {
        requestAnimationFrame(tick);
      }
    };

    requestAnimationFrame(tick);
  }, [measureHotspots]);

  useEffect(() => {
    if (!ready) return;
    const handleResize = () => settleHotspots();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [ready, settleHotspots]);

  useEffect(() => {
    if (!directoryOpen && !readerTextOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDirectoryOpen(false);
        setReaderTextOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [directoryOpen, readerTextOpen]);

  const onPageChange = useCallback(
    (detail: PageChangeDetail) => {
      setView({
        page: detail.page,
        pages: detail.visiblePages,
        count: detail.pageCount,
      });
      setHotspots([]);
      setHoveredKey(null);
      settleHotspots();
    },
    [settleHotspots]
  );

  const runBlockAction = useCallback((action: MagazineBlockAction) => {
    if (action.kind === 'project' && action.value) {
      setActiveWorkId(action.value);
      return;
    }
    if (action.kind === 'url' && action.value) {
      try {
        const parsed = new URL(action.value);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
        }
      } catch {
        // Invalid URL ignored
      }
      return;
    }
    if (action.kind === 'email' && action.value) {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(action.value)) {
        window.location.assign(`mailto:${action.value}`);
      }
    }
  }, []);

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pointerDownRef.current = { x: event.clientX, y: event.clientY };
    setHoveredKey(null);
  };

  const handleStagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerDownRef.current || hotspots.length === 0) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const hit = hitTestHotspot(hotspots, event.clientX - rect.left, event.clientY - rect.top);
    setHoveredKey(hit ? hit.key : null);
  };

  const handleStagePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const down = pointerDownRef.current;
    pointerDownRef.current = null;
    const wrap = wrapRef.current;
    const instance = readerRef.current?.instance;

    if (down && wrap && hotspots.length > 0 && !instance?.turning) {
      const dist = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      if (dist <= CLICK_DRAG_THRESHOLD_PX) {
        const rect = wrap.getBoundingClientRect();
        const hit = hitTestHotspot(hotspots, event.clientX - rect.left, event.clientY - rect.top);
        if (hit) {
          runBlockAction(hit.action);
          return;
        }
      }
    }

    settleHotspots();
  };

  const drawerIndex = useMemo(() => {
    if (!activeWorkId) return null;
    const idx = projects.findIndex((p) => p.id === activeWorkId);
    return idx >= 0 ? idx : null;
  }, [activeWorkId, projects]);

  const firstPage = view.pages.length ? view.pages[0] + 1 : view.page + 1;
  const lastPage = view.pages.length ? view.pages[view.pages.length - 1] + 1 : firstPage;
  const total = activeDoc.pages.length;
  const pageLabel =
    firstPage === lastPage ? pad(firstPage) : `${pad(firstPage)}–${pad(lastPage)}`;
  const atStart = view.page <= 0;
  const atEnd = lastPage >= total;
  const loadingPercent = total > 0 ? Math.round((progress.done / total) * 100) : 0;
  const visibleSections = SECTION_NAV_ITEMS.filter((item) => anchors[item.key] !== undefined);

  const goToPage = (index: number) => {
    readerRef.current?.goTo(index);
    setDirectoryOpen(false);
    setReaderTextOpen(false);
  };

  return (
    <main className="leafthrough-site">
      <header className="leafthrough-header">
        <button
          type="button"
          className="leafthrough-brand"
          onClick={() => goToPage(0)}
          aria-label={`${siteName} — kembali ke cover`}
        >
          <span className="leafthrough-mark" aria-hidden="true">
            <BookOpen size={15} />
          </span>
          <strong>{siteName}</strong>
        </button>

        <nav className="leafthrough-nav" aria-label="Navigasi bagian majalah">
          <button
            type="button"
            className={view.page === 0 ? 'is-active' : undefined}
            onClick={() => goToPage(0)}
            disabled={!ready}
          >
            Cover
          </button>
          {visibleSections.map((item) => {
            const target = anchors[item.key]!;
            const isCurrent = view.pages.includes(target);
            return (
              <button
                key={item.key}
                type="button"
                className={isCurrent ? 'is-active' : undefined}
                onClick={() => goToPage(target)}
                disabled={!ready}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="leafthrough-site-actions">
          <button
            type="button"
            className="leafthrough-pill-btn"
            onClick={() => setDirectoryOpen(true)}
          >
            <List size={14} />
            <span>Daftar halaman</span>
          </button>
          <button
            type="button"
            className="leafthrough-pill-btn"
            onClick={() => setReaderTextOpen(true)}
          >
            <FileText size={14} />
            <span>Baca teks</span>
          </button>
        </div>

        <p className="leafthrough-credit">LeafThrough (MIT)</p>
      </header>

      <section className="leafthrough-stage" aria-label={`Majalah portofolio ${siteName}`}>
        {ready ? (
          <div
            className="leafthrough-reader-wrap"
            ref={wrapRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerLeave={() => setHoveredKey(null)}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={() => {
              pointerDownRef.current = null;
              setHoveredKey(null);
              settleHotspots();
            }}
          >
            <LeafThrough
              ref={readerRef}
              className="leafthrough-reader"
              pages={readerPages}
              label={`Majalah portofolio ${siteName}`}
              layout="auto"
              pageAspect={MAGAZINE_PAGE_ASPECT}
              paper={{
                grain: true,
                grainStrength: 0.08,
                backColor: activeDoc.theme.paper || '#f4f0e6',
                metalness: 0.04,
                roughness: 0.72,
                inkGloss: 0.18,
              }}
              lighting={{
                ambient: { sky: '#ffffff', ground: '#efe7d6', intensity: 1.9 },
                shadows: true,
                floorShadow: 0.12,
              }}
              interaction={{ keyboard: 'global' }}
              onPageChange={onPageChange}
              onReady={() => settleHotspots()}
              onError={(error, pageIndex) =>
                console.error('[LeafThrough] Halaman gagal dimuat:', pageIndex, error)
              }
              style={{ width: '100%', cursor: hoveredKey ? 'pointer' : undefined }}
            />

            {/* Visual highlight saja (pointer-events: none agar tidak pernah memblokir drag). */}
            {hotspots.length ? (
              <div className="leafthrough-hotspots" aria-hidden="true">
                {hotspots.map((spot) => {
                  const isHovered = spot.key === hoveredKey;
                  return (
                    <div
                      key={spot.key}
                      className={`leafthrough-hotspot-passive${isHovered ? ' is-hovered' : ''}`}
                      style={{
                        left: spot.left,
                        top: spot.top,
                        width: spot.width,
                        height: spot.height,
                      }}
                    >
                      <span className="leafthrough-hotspot-card">
                        <strong>{spot.label}</strong>
                        {spot.subtitle ? <em>{spot.subtitle}</em> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="leafthrough-loading" data-preview-loading>
            <p>Menyiapkan halaman</p>
            <div className="leafthrough-loading-bar" aria-hidden="true">
              <span style={{ width: `${loadingPercent}%` }} />
            </div>
            <small>
              {progress.done} / {progress.total || total} halaman
            </small>
          </div>
        )}

        <div className="leafthrough-navigation" aria-label="Navigasi halaman">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            onClick={() => readerRef.current?.prev()}
            disabled={!ready || atStart}
          >
            <ArrowLeft size={18} />
          </button>
          <span aria-live="polite">{ready ? `${pageLabel} / ${pad(total)}` : '—'}</span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            onClick={() => readerRef.current?.next()}
            disabled={!ready || atEnd}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </section>

      {/* Panggung DOM off-screen untuk dirasterisasi menjadi WebP blob URL. */}
      <div className="leafthrough-sheets" ref={sheetsRef} aria-hidden="true">
        <MagazineDocument
          doc={activeDoc}
          projectMap={projectMap}
          contact={contactBinding}
          hidden={false}
          mode="public"
        />
      </div>

      {/* Daftar halaman & karya (juga untuk navigasi mobile) */}
      {directoryOpen ? (
        {/* unslop-anything-ignore clickable-div: backdrop/shell click-to-close, keyboard uses Escape or a close button */}
        <div
          className="leafthrough-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDirectoryOpen(false);
          }}
        >
          <section
            className="leafthrough-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Daftar halaman"
          >
            <div className="leafthrough-modal-head">
              <h2>Daftar halaman</h2>
              <button
                type="button"
                className="leafthrough-drawer-close"
                aria-label="Tutup daftar halaman"
                onClick={() => setDirectoryOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <ul className="leafthrough-list-items">
              {transcripts.map((item, idx) => (
                <li key={item.pageId}>
                  <button
                    type="button"
                    onClick={() => goToPage(idx)}
                    disabled={!ready}
                  >
                    <span className="leafthrough-list-index">{pad(item.pageNumber)}</span>
                    <span className="leafthrough-list-body">
                      <strong>{item.alt}</strong>
                      {item.plainText ? (
                        <em>{item.plainText.replace(/\s+/g, ' ').slice(0, 80)}</em>
                      ) : (
                        <em>Halaman kosong</em>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {/* Mode Baca Teks (aksesibilitas, mobile, & teks dapat dipilih) */}
      {readerTextOpen ? (
        {/* unslop-anything-ignore clickable-div: backdrop/shell click-to-close, keyboard uses Escape or a close button */}
        <div
          className="leafthrough-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReaderTextOpen(false);
          }}
        >
          <section
            className="leafthrough-modal-card leafthrough-text-reader"
            role="dialog"
            aria-modal="true"
            aria-label="Mode baca teks"
          >
            <div className="leafthrough-modal-head">
              <h2>Mode baca teks — {siteName}</h2>
              <button
                type="button"
                className="leafthrough-drawer-close"
                aria-label="Tutup mode baca teks"
                onClick={() => setReaderTextOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="leafthrough-text-pages">
              {transcripts.map((page) => (
                <article key={page.pageId} className="leafthrough-text-page">
                  <h3>{page.label}</h3>
                  {page.entries.length === 0 ? (
                    <p className="leafthrough-text-muted">(Halaman visual tanpa teks)</p>
                  ) : (
                    page.entries.map((entry) => {
                      if (entry.kind === 'heading') {
                        return <h4 key={entry.blockId}>{entry.text}</h4>;
                      }
                      if (entry.kind === 'quote') {
                        return <blockquote key={entry.blockId}>{entry.text}</blockquote>;
                      }
                      if (entry.kind === 'image' && entry.imageUrl) {
                        return (
                          <figure key={entry.blockId} className="leafthrough-text-figure">
                            <img src={entry.imageUrl} alt={entry.alt || ''} />
                            {entry.alt ? <figcaption>{entry.alt}</figcaption> : null}
                          </figure>
                        );
                      }
                      if (entry.kind === 'project' && entry.action?.kind === 'project') {
                        return (
                          <p key={entry.blockId}>
                            <button
                              type="button"
                              className="leafthrough-text-link"
                              onClick={() => {
                                setReaderTextOpen(false);
                                if (entry.action?.value) setActiveWorkId(entry.action.value);
                              }}
                            >
                              {entry.text} →
                            </button>
                          </p>
                        );
                      }
                      return <p key={entry.blockId}>{entry.text}</p>;
                    })
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <WorkDrawer
        works={projects}
        activeIndex={drawerIndex}
        onClose={() => setActiveWorkId(null)}
        onSelect={(index) => {
          const next = projects[index];
          if (next) setActiveWorkId(next.id);
        }}
      />
    </main>
  );
}
