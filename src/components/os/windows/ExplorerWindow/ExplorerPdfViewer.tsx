'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getProxiedUrl } from '@/lib/utils';
import type { PdfBookPage } from './ExplorerPdfBookStage';

const ExplorerPdfBookStage = dynamic(() => import('./ExplorerPdfBookStage'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      <span>Menyiapkan efek buku 3D…</span>
    </div>
  ),
});

interface ExplorerPdfViewerProps {
  url: string;
  title: string;
}

const MAX_RENDERED_PAGES = 40;
const MAX_CANVAS_LONG_EDGE = 1400;

async function canvasToBlobUrl(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(resolve, 'image/webp', 0.9);
    } else {
      resolve(null);
    }
  });
  if (blob) return URL.createObjectURL(blob);
  return canvas.toDataURL('image/png');
}

function revokeBlobUrls(pages: PdfBookPage[]) {
  for (const p of pages) {
    if (p.src.startsWith('blob:')) {
      URL.revokeObjectURL(p.src);
    }
  }
}

/**
 * ExplorerPdfViewer — Opsi 3 Hybrid (macOS Preview + Mode Buku LeafThrough 3D).
 * - Lazy-load `pdfjs-dist` khusus saat PDF dibuka (0 beban di halaman awal).
 * - Mode Preview: cepat, tajam, zoom 60%–200%, panah halaman, unduh.
 * - Mode Buku: efek lipatan kertas 3D `leafthrough/react` (`layout="auto"` →
 *   2 halaman di Desktop/Tablet, 1 halaman lipat ke belakang di HP).
 * - Fallback otomatis ke `<iframe>` jika PDF gagal dirender client-side.
 */
export function ExplorerPdfViewer({ url, title }: ExplorerPdfViewerProps) {
  const resolvedUrl = getProxiedUrl(url);
  const [mode, setMode] = useState<'preview' | 'book'>('preview');
  const [pages, setPages] = useState<PdfBookPage[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [renderedCount, setRenderedCount] = useState(0);
  const [pageAspect, setPageAspect] = useState(0.726);
  const [currentPage, setCurrentPage] = useState(0);
  const [bookVisiblePages, setBookVisiblePages] = useState<number[]>([0]);
  const [zoom, setZoom] = useState(100);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [fallbackToIframe, setFallbackToIframe] = useState(false);
  const titleRef = useRef(title);
  const viewerRootRef = useRef<HTMLDivElement>(null);
  const activeTaskDestroyRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);
  const [navSignal, setNavSignal] = useState<{
    seq: number;
    action: 'prev' | 'next' | 'goto';
    targetPage?: number;
  }>({ seq: 0, action: 'goto' });

  useEffect(() => {
    let cancelled = false;
    const createdPages: PdfBookPage[] = [];

    const renderPdf = async () => {
      setLoading(true);
      setLoadError(null);
      setFallbackToIframe(false);
      setPages([]);
      setTotalPages(0);
      setRenderedCount(0);
      setCurrentPage(0);
      setBookVisiblePages([0]);

      let loadingTask: { promise: Promise<unknown>; destroy: () => Promise<void> } | null = null;
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const task = pdfjs.getDocument({
          url: resolvedUrl,
          standardFontDataUrl: '/pdf-standard-fonts/',
          withCredentials: false,
        });
        loadingTask = task as unknown as { promise: Promise<unknown>; destroy: () => Promise<void> };
        activeTaskDestroyRef.current = () => {
          void task.destroy().catch(() => undefined);
        };
        const pdf = await task.promise;
        if (cancelled) {
          return;
        }

        const docPageCount = pdf.numPages;
        const limit = Math.min(docPageCount, MAX_RENDERED_PAGES);
        setTotalPages(docPageCount);

        for (let pageNum = 1; pageNum <= limit; pageNum++) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNum);
          const baseViewport = page.getViewport({ scale: 1 });

          if (pageNum === 1 && baseViewport.width > 0 && baseViewport.height > 0) {
            setPageAspect(baseViewport.width / baseViewport.height);
          }

          const longest = Math.max(baseViewport.width, baseViewport.height, 1);
          const scale = Math.min(2, MAX_CANVAS_LONG_EDGE / longest);
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Canvas 2D context unavailable');
          }

          await page.render({ canvasContext: ctx, viewport, canvas }).promise;

          let plainText = '';
          try {
            const textContent = await page.getTextContent();
            plainText = textContent.items
              .map((item) => ('str' in item ? item.str : ''))
              .join(' ')
              .trim()
              .slice(0, 600);
          } catch {
            // Ekstraksi teks opsional — abaikan jika PDF berbasis gambar.
          }

          const src = await canvasToBlobUrl(canvas);
          canvas.width = 0;
          canvas.height = 0;
          page.cleanup();

          if (cancelled) {
            if (src.startsWith('blob:')) URL.revokeObjectURL(src);
            break;
          }

          const entry: PdfBookPage = {
            src,
            alt: `${titleRef.current} — Halaman ${pageNum}`,
            text: plainText,
          };
          createdPages.push(entry);
          setPages([...createdPages]);
          setRenderedCount(pageNum);
          if (pageNum === 1) {
            setLoading(false);
          }
        }

        if (!cancelled) {
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        const isNetworkOrMissing =
          (typeof navigator !== 'undefined' && navigator.onLine === false) ||
          /missing pdf|unexpected server response|failed to fetch|network|404/i.test(msg);
        revokeBlobUrls(createdPages);
        if (isNetworkOrMissing) {
          setLoadError(
            typeof navigator !== 'undefined' && navigator.onLine === false
              ? 'Koneksi internet terputus. Dokumen PDF tidak dapat dimuat.'
              : 'Dokumen PDF tidak ditemukan atau gagal diunduh dari server.'
          );
          setLoading(false);
        } else {
          console.warn('[ExplorerPdfViewer] Fallback ke iframe PDF:', err);
          setFallbackToIframe(true);
          setLoading(false);
        }
      } finally {
        activeTaskDestroyRef.current = null;
        if (loadingTask) {
          await loadingTask.destroy().catch(() => undefined);
        }
      }
    };

    void renderPdf();

    return () => {
      cancelled = true;
      activeTaskDestroyRef.current?.();
      activeTaskDestroyRef.current = null;
      revokeBlobUrls(createdPages);
    };
  }, [resolvedUrl, retryKey]);

  const pageCount = pages.length;
  const canBookMode = pageCount >= 2 && !fallbackToIframe;
  const isRenderingMore = totalPages > 0 && renderedCount < Math.min(totalPages, MAX_RENDERED_PAGES);

  const visibleInBook = bookVisiblePages.length > 0 ? bookVisiblePages : [currentPage];
  const firstVisiblePage = mode === 'book' ? Math.min(...visibleInBook) : currentPage;
  const lastVisiblePage = mode === 'book' ? Math.max(...visibleInBook) : currentPage;
  const canGoPrev = firstVisiblePage > 0;
  const canGoNext = lastVisiblePage < pageCount - 1;
  const pageCounterLabel =
    mode === 'book' && firstVisiblePage !== lastVisiblePage
      ? `${firstVisiblePage + 1}–${lastVisiblePage + 1} / ${totalPages || pageCount}`
      : `${firstVisiblePage + 1} / ${totalPages || pageCount}`;

  const handlePrev = useCallback(() => {
    if (mode === 'book') {
      setNavSignal((prev) => ({ seq: prev.seq + 1, action: 'prev' }));
    } else {
      setCurrentPage((prev) => Math.max(0, prev - 1));
    }
  }, [mode]);

  const handleNext = useCallback(() => {
    if (mode === 'book') {
      setNavSignal((prev) => ({ seq: prev.seq + 1, action: 'next' }));
    } else {
      setCurrentPage((prev) => Math.min(Math.max(0, pageCount - 1), prev + 1));
    }
  }, [mode, pageCount]);

  useEffect(() => {
    if (fallbackToIframe || loadError || pageCount <= 1) return;
    if (mode === 'book' && isRenderingMore) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          Boolean(target.closest('[data-leafthrough]')))
      ) {
        return;
      }
      // Hanya proses tombol panah saat jendela Explorer yang memuat viewer ini
      // sedang aktif difokuskan (bukan saat fokus di body/jendela lain).
      const container = viewerRootRef.current;
      const activeElement = document.activeElement;
      const focusScope = container?.closest('[data-window-id]') ?? container;
      if (
        !focusScope ||
        !activeElement ||
        activeElement === document.body ||
        !(activeElement === focusScope || focusScope.contains(activeElement))
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fallbackToIframe, handleNext, handlePrev, isRenderingMore, loadError, mode, pageCount]);

  const activePreviewPage = pages[currentPage] ?? pages[0];

  return (
    <div
      ref={viewerRootRef}
      tabIndex={-1}
      className="flex h-full w-full flex-col overflow-hidden bg-[#ECECEF] outline-none [&_a]:!min-h-0 [&_a]:!min-w-0 [&_button]:!min-h-0 [&_button]:!min-w-0 dark:bg-zinc-900"
    >
      {/* Toolbar macOS Preview — tipis, tenang, responsif */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 bg-[#F5F5F7]/90 px-3 py-1.5 backdrop-blur-md dark:border-white/10 dark:bg-zinc-800/90">
        {/* Kiri: Switcher Preview | Mode Buku */}
        <div
          className="inline-flex items-center rounded-md bg-black/[0.06] p-0.5 dark:bg-white/10"
          role="group"
          aria-label="Mode tampilan PDF"
        >
          <button
            type="button"
            aria-pressed={mode === 'preview'}
            onClick={() => setMode('preview')}
            className={`inline-flex h-6 min-h-0 min-w-0 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors ${
              mode === 'preview'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <FileText className="h-3 w-3" aria-hidden="true" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            aria-pressed={mode === 'book'}
            disabled={!canBookMode}
            title={
              canBookMode
                ? 'Baca dengan efek buku 3D bolak-balik'
                : 'Mode Buku aktif untuk PDF minimal 2 halaman'
            }
            onClick={() => setMode('book')}
            className={`inline-flex h-6 min-h-0 min-w-0 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              mode === 'book'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            <span>Mode Buku</span>
          </button>
        </div>

        {/* Tengah: Navigasi Halaman + Zoom (khusus Preview) */}
        {!fallbackToIframe && pageCount > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                disabled={!canGoPrev || (mode === 'book' && isRenderingMore)}
                aria-label="Halaman sebelumnya"
                className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded text-slate-700 transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-[60px] text-center font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-200">
                {pageCounterLabel}
              </span>
              <button
                type="button"
                onClick={handleNext}
                disabled={!canGoNext || (mode === 'book' && isRenderingMore)}
                aria-label="Halaman berikutnya"
                className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded text-slate-700 transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {mode === 'preview' && (
              <div className="hidden items-center gap-1 border-l border-black/10 pl-2 sm:flex dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(60, z - 20))}
                  disabled={zoom <= 60}
                  aria-label="Perkecil halaman"
                  className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded text-slate-700 transition-colors hover:bg-black/5 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="w-9 text-center font-mono text-[10.5px] tabular-nums text-slate-600 dark:text-slate-300">
                  {zoom}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(200, z + 20))}
                  disabled={zoom >= 200}
                  aria-label="Perbesar halaman"
                  className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded text-slate-700 transition-colors hover:bg-black/5 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Kanan: Buka Tab Baru & Unduh */}
        <div className="flex items-center gap-1.5">
          {isRenderingMore && (
            <span className="hidden items-center gap-1 font-mono text-[10px] text-slate-500 sm:inline-flex">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              {renderedCount}/{Math.min(totalPages, MAX_RENDERED_PAGES)}
            </span>
          )}
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka PDF di tab baru"
            aria-label="Buka PDF di tab baru"
            className="inline-flex h-6 w-6 min-h-0 min-w-0 items-center justify-center rounded text-slate-600 transition-colors hover:bg-black/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href={resolvedUrl}
            download={title.endsWith('.pdf') ? title : `${title}.pdf`}
            title="Unduh PDF"
            aria-label="Unduh PDF"
            className="inline-flex h-6 w-6 min-h-0 min-w-0 items-center justify-center rounded text-slate-600 transition-colors hover:bg-black/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Area Konten Utama */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {loading ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Memuat dokumen PDF…</span>
          </div>
        ) : loadError ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-xs text-slate-600 dark:text-slate-300">
            <p className="max-w-sm font-medium">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setLoading(true);
                setRetryKey((k) => k + 1);
              }}
              className="inline-flex h-8 cursor-pointer items-center rounded-md bg-[#1E45FB] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8]"
            >
              Coba Lagi
            </button>
          </div>
        ) : fallbackToIframe ? (
          <iframe
            src={resolvedUrl}
            title={title}
            className="h-full w-full border-0 bg-white"
          />
        ) : mode === 'book' && canBookMode ? (
          isRenderingMore ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>
                Menyiapkan halaman {renderedCount} / {Math.min(totalPages, MAX_RENDERED_PAGES)}{' '}
                untuk Mode Buku 3D…
              </span>
            </div>
          ) : (
            <ExplorerPdfBookStage
              pages={pages}
              title={title}
              pageAspect={pageAspect}
              currentPage={currentPage}
              navSignal={navSignal}
              onPageChange={(idx, visiblePages) => {
                setCurrentPage(idx);
                setBookVisiblePages(visiblePages);
              }}
            />
          )
        ) : activePreviewPage ? (
          <div
            data-lenis-prevent
            className="flex h-full w-full flex-col items-center overflow-auto p-4 sm:p-6"
          >
            <div
              className="flex items-start justify-center transition-[width] duration-150"
              style={{ width: `${zoom}%`, maxWidth: zoom <= 100 ? '820px' : 'none' }}
            >
              <img
                src={activePreviewPage.src}
                alt={activePreviewPage.alt}
                className="h-auto w-full rounded-sm bg-white shadow-md ring-1 ring-black/10"
                draggable={false}
              />
            </div>

            {/* Strip thumbnail ringkas jika halaman > 1 */}
            {pageCount > 1 && (
              <div className="mt-4 flex max-w-full items-center gap-2 overflow-x-auto pb-1">
                {pages.map((p, idx) => {
                  const isCurrent = idx === currentPage;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentPage(idx)}
                      aria-label={`Buka halaman ${idx + 1}`}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`relative h-12 w-9 shrink-0 min-h-0 min-w-0 cursor-pointer overflow-hidden rounded border bg-white p-0 transition-opacity ${
                        isCurrent
                          ? 'border-blue-600 ring-2 ring-blue-600/30'
                          : 'border-black/15 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={p.src}
                        alt=""
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {totalPages > MAX_RENDERED_PAGES && (
              <p className="mt-3 text-[11px] text-slate-500">
                Menampilkan {MAX_RENDERED_PAGES} dari {totalPages} halaman. Klik ikon tab baru atau
                unduh untuk melihat keseluruhan dokumen.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
