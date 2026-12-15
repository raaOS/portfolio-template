'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  LeafThrough,
  type LeafThroughHandle,
  type PageChangeDetail,
} from 'leafthrough/react';
import MagazineDocument from '@/components/templates/leafthrough/MagazineDocument';
import { useSheetCanvases } from '@/components/templates/leafthrough/useSheetCanvases';
import { checkPublishable } from '@/lib/magazine/schema';
import { buildDocumentTranscripts } from '@/lib/magazine/transcript';
import {
  MAGAZINE_PAGE_ASPECT,
  type MagazineContactBinding,
  type MagazineDoc,
  type MagazineProjectBinding,
} from '@/types/magazine';

interface PreviewDialogProps {
  open: boolean;
  doc: MagazineDoc;
  projectMap?: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  onClose: () => void;
}

export default function PreviewDialog({
  open,
  doc,
  projectMap = {},
  contact,
  onClose,
}: PreviewDialogProps) {
  const readerRef = useRef<LeafThroughHandle>(null);
  const sheetsRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ page: 0, pages: [] as number[] });

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const revisionKey = useMemo(
    () => (open ? `${doc.pages.length}:${JSON.stringify(doc.pages).length}` : 'closed'),
    [doc.pages, open]
  );

  const { pageUrls, progress } = useSheetCanvases(
    sheetsRef,
    doc.pages.length,
    revisionKey,
    open
  );

  const transcripts = useMemo(
    () => buildDocumentTranscripts(doc, projectMap, contact),
    [contact, doc, projectMap]
  );

  if (!open) return null;

  const publishCheck = checkPublishable(doc);
  const ready = doc.pages.length > 0 && pageUrls.length === doc.pages.length;
  const readerPages = pageUrls.map((src, idx) => ({
    src,
    alt: transcripts[idx]?.alt || `Halaman ${idx + 1}`,
    text: transcripts[idx]?.plainText || '',
  }));

  const firstPage = view.pages.length ? view.pages[0] + 1 : view.page + 1;
  const lastPage = view.pages.length ? view.pages[view.pages.length - 1] + 1 : firstPage;
  const pageLabel =
    firstPage === lastPage
      ? `${firstPage} / ${doc.pages.length}`
      : `${firstPage}–${lastPage} / ${doc.pages.length}`;
  const pct =
    doc.pages.length > 0 ? Math.round((progress.done / doc.pages.length) * 100) : 0;

  return (
    {/* unslop-anything-ignore clickable-div: backdrop/shell click-to-close, keyboard uses Escape or a close button */}
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau 3D Draft Majalah"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* unslop-anything-ignore clickable-div: backdrop/shell click-to-close, keyboard uses Escape or a close button */}
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-black/10 bg-[#f5f1e8] text-[#1d1d1f] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ded8ca] bg-[#fffdf8] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Pratinjau 3D Draft Majalah</h2>
              <p className="text-[11px] text-[#86868b]">
                {doc.pages.length} halaman · {doc.format}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {publishCheck.ok ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Siap publish
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                {publishCheck.issues[0]}
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
              aria-label="Tutup pratinjau"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="relative flex min-h-[420px] flex-1 flex-col items-center justify-center p-4">
          {ready ? (
            <LeafThrough
              ref={readerRef}
              pages={readerPages}
              label="Pratinjau 3D Draft Majalah"
              layout="auto"
              pageAspect={MAGAZINE_PAGE_ASPECT}
              paper={{
                grain: true,
                backColor: doc.theme.paper || '#f4f0e6',
              }}
              lighting={{ shadows: true, floorShadow: 0.12 }}
              interaction={{ keyboard: true }}
              onPageChange={(detail: PageChangeDetail) =>
                setView({ page: detail.page, pages: detail.visiblePages })
              }
              style={{ width: '100%', height: 'min(64vh, 560px)' }}
            />
          ) : (
            <div className="flex w-full max-w-sm flex-col items-center gap-2 text-center">
              <p className="text-xs font-medium uppercase tracking-widest text-[#6e6e73]">
                Merasterisasi draft...
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e2dbcb]">
                <div
                  className="h-full bg-[#77826a] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[11px] text-[#86868b]">
                {progress.done} / {progress.total || doc.pages.length} halaman
              </span>
            </div>
          )}

          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              disabled={!ready || view.page <= 0}
              onClick={() => readerRef.current?.prev()}
              className="rounded-full border border-[#ded8ca] bg-white p-2 text-[#6e6e73] transition-colors hover:border-[#1d1d1f]/30 hover:text-[#1d1d1f] disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[80px] text-center font-mono text-xs text-[#424245]">
              {ready ? pageLabel : '—'}
            </span>
            <button
              type="button"
              disabled={!ready || lastPage >= doc.pages.length}
              onClick={() => readerRef.current?.next()}
              className="rounded-full border border-[#ded8ca] bg-white p-2 text-[#6e6e73] transition-colors hover:border-[#1d1d1f]/30 hover:text-[#1d1d1f] disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Panggung rasterisasi off-screen — hanya dirender saat modal pratinjau terbuka */}
        <div
          ref={sheetsRef}
          aria-hidden="true"
          style={{ position: 'fixed', left: -100000, top: 0, pointerEvents: 'none' }}
        >
          <MagazineDocument
            doc={doc}
            projectMap={projectMap}
            contact={contact}
            hidden={false}
            mode="public"
          />
        </div>
      </div>
    </div>
  );
}
