'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Play, X } from 'lucide-react';
import MagazineSheet from '@/components/templates/leafthrough/MagazineSheet';
import { buildDocumentTranscripts } from '@/lib/magazine/transcript';
import {
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlockAction,
  type MagazineContactBinding,
  type MagazineDoc,
  type MagazineProjectBinding,
} from '@/types/magazine';
import SlidingSegmented from './SlidingSegmented';

interface MobileReaderPreviewProps {
  doc: MagazineDoc;
  activePageIndex: number;
  effectReplayKey: number;
  projectMap: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  onSelectPageIndex: (pageIndex: number) => void;
  onReplayEffects: () => void;
}

const MOBILE_SHEET_WIDTH = 342;
const MOBILE_SCALE = MOBILE_SHEET_WIDTH / MAGAZINE_PAGE_WIDTH;
const MOBILE_SHEET_HEIGHT = Math.round(MAGAZINE_PAGE_HEIGHT * MOBILE_SCALE);

export default function MobileReaderPreview({
  doc,
  activePageIndex,
  effectReplayKey,
  projectMap,
  contact,
  onSelectPageIndex,
  onReplayEffects,
}: MobileReaderPreviewProps) {
  const [mobileMode, setMobileMode] = useState<'visual' | 'text'>('visual');
  const [previewProjectId, setPreviewProjectId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showMobileToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  const transcripts = useMemo(
    () => buildDocumentTranscripts(doc, projectMap, contact),
    [contact, doc, projectMap]
  );

  const safeIndex = Math.max(0, Math.min(doc.pages.length - 1, activePageIndex));
  const currentPage = doc.pages[safeIndex] || doc.pages[0];
  const activeProject = previewProjectId ? projectMap[previewProjectId] : undefined;

  const handleAction = (action: MagazineBlockAction) => {
    if (action.kind === 'page' && typeof action.value === 'number') {
      const targetIdx = Math.max(0, Math.min(doc.pages.length - 1, action.value - 1));
      onSelectPageIndex(targetIdx);
      showMobileToast(`Lompat ke Halaman ${targetIdx + 1}`);
      return;
    }
    if (action.kind === 'copy-email' && action.value) {
      try {
        void navigator.clipboard?.writeText(action.value);
      } catch {
        // Ignore clipboard error in restricted preview
      }
      showMobileToast(`Email disalin: ${action.value}`);
      return;
    }
    if (action.kind === 'project' && action.value) {
      setPreviewProjectId(action.value);
      return;
    }
    if (action.kind === 'url' && action.value) {
      try {
        const parsed = new URL(action.value);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
        }
      } catch {
        // Ignore invalid URL
      }
      return;
    }
    if (action.kind === 'email' && action.value) {
      showMobileToast(`Mailto: ${action.value}`);
    }
  };

  return (
    <div
      data-mobile-reader-preview
      className="flex min-h-full min-w-full flex-col items-center justify-start p-6"
      style={{
        backgroundImage: 'radial-gradient(rgba(0,0,0,0.07) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        backgroundColor: '#f5f5f7',
      }}
    >
      {/* Kontrol atas pratinjau HP */}
      <div className="mb-3 flex items-center gap-2">
        <SlidingSegmented
          ariaLabel="Mode baca HP"
          value={mobileMode}
          onChange={setMobileMode}
          options={[
            { value: 'visual', label: 'Halaman Visual' },
            { value: 'text', label: 'Mode Baca Teks' },
          ]}
        />
        {mobileMode === 'visual' ? (
          <button
            type="button"
            onClick={onReplayEffects}
            className="inline-flex h-7 min-h-0 items-center gap-1 rounded-md border border-[#0D0D10] bg-[#CDF22B] px-2.5 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#c2e81f]"
          >
            <Play className="h-3 w-3" />
            Putar Efek
          </button>
        ) : null}
      </div>

      {/* Bingkai Ponsel 390px Flat Minimal Brutalism */}
      <div
        className="relative flex w-[390px] max-w-full flex-col overflow-hidden rounded-[28px] border-2 border-[#0D0D10] bg-white"
        style={{ minHeight: 640 }}
      >
        {/* Status bar ponsel */}
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-black/[0.08] bg-[#F8F8F6] px-5 text-[11px] font-semibold text-[#0D0D10]">
          <span>Pratinjau HP · 390px</span>
          <span className="font-mono text-[10px] text-[#6e6e73]">
            {String(safeIndex + 1).padStart(2, '0')} / {String(doc.pages.length).padStart(2, '0')}
          </span>
        </div>

        {/* Area layar utama */}
        {mobileMode === 'visual' ? (
          <div className="flex flex-1 flex-col items-center justify-between bg-[#F8F8F6] px-5 py-4">
            <div
              className="relative overflow-hidden border border-black/15 bg-white"
              style={{
                width: MOBILE_SHEET_WIDTH,
                height: MOBILE_SHEET_HEIGHT,
              }}
            >
              <div
                style={{
                  width: MAGAZINE_PAGE_WIDTH,
                  height: MAGAZINE_PAGE_HEIGHT,
                  transform: `scale(${MOBILE_SCALE})`,
                  transformOrigin: 'top left',
                }}
              >
                <MagazineSheet
                  key={`${currentPage.id}:${effectReplayKey}`}
                  page={currentPage}
                  pageNumber={safeIndex + 1}
                  projectMap={projectMap}
                  contact={contact}
                  theme={doc.theme}
                  master={doc.master}
                  mode="public"
                  animateEffects
                  effectReplayKey={effectReplayKey}
                  interactiveActions
                  onBlockAction={handleAction}
                />
              </div>
            </div>

            {/* Navigasi geser halaman di bawah layar HP */}
            <div className="mt-4 flex w-full items-center justify-between">
              <button
                type="button"
                disabled={safeIndex <= 0}
                onClick={() => onSelectPageIndex(safeIndex - 1)}
                className="inline-flex h-8 min-h-0 items-center gap-1 rounded-full border border-[#0D0D10] bg-white px-3 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-black/[0.04] disabled:opacity-30"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </button>
              <span className="font-mono text-[11px] font-medium text-[#6e6e73]">
                Hal. {safeIndex + 1}
              </span>
              <button
                type="button"
                disabled={safeIndex >= doc.pages.length - 1}
                onClick={() => onSelectPageIndex(safeIndex + 1)}
                className="inline-flex h-8 min-h-0 items-center gap-1 rounded-full border border-[#0D0D10] bg-white px-3 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-black/[0.04] disabled:opacity-30"
              >
                Berikutnya
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="max-h-[580px] flex-1 space-y-5 overflow-y-auto px-5 py-4 text-[13px] text-[#0D0D10]">
            {transcripts.map((t, idx) => (
              <section
                key={t.pageId}
                className={idx > 0 ? 'border-t border-black/10 pt-4' : ''}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[#6e6e73] uppercase">
                    {t.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPageIndex(idx);
                      setMobileMode('visual');
                    }}
                    className="h-6 min-h-0 rounded border border-black/15 px-2 text-[10px] font-medium text-[#1E45FB]"
                  >
                    Lihat Visual
                  </button>
                </div>

                {t.entries.length === 0 ? (
                  <p className="text-[12px] text-[#86868b]">(Halaman visual tanpa teks)</p>
                ) : (
                  <div className="space-y-2">
                    {t.entries.map((entry) => {
                      if (entry.kind === 'heading') {
                        return (
                          <h3 key={entry.blockId} className="text-[18px] font-bold leading-snug">
                            {entry.text}
                          </h3>
                        );
                      }
                      if (entry.kind === 'quote') {
                        return (
                          <blockquote
                            key={entry.blockId}
                            className="border-l-2 border-[#0D0D10] pl-3 italic text-[#424245]"
                          >
                            {entry.text}
                          </blockquote>
                        );
                      }
                      if (entry.action) {
                        return (
                          <button
                            key={entry.blockId}
                            type="button"
                            onClick={() => entry.action && handleAction(entry.action)}
                            className="inline-flex min-h-0 items-center gap-1 text-left text-[12px] font-semibold text-[#1E45FB] underline"
                          >
                            {entry.text} →
                          </button>
                        );
                      }
                      return (
                        <p key={entry.blockId} className="leading-relaxed text-[#2b2722]">
                          {entry.text}
                        </p>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* Drawer mini karya di dalam layar HP saat hotspot karya diklik */}
        {activeProject ? (
          <div className="absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-[#0D0D10] bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#6e6e73]">
                  Pratinjau Karya
                </span>
                <h4 className="text-[14px] font-bold text-[#0D0D10]">{activeProject.title}</h4>
                <p className="text-[11px] text-[#6e6e73]">
                  {[activeProject.client, activeProject.year].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProjectId(null)}
                aria-label="Tutup pratinjau karya"
                className="flex h-7 min-h-0 w-7 items-center justify-center rounded-full border border-black/15 text-[#0D0D10]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {activeProject.description ? (
              <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-[#424245]">
                {activeProject.description}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Toast salin email / lompat halaman di dalam layar HP */}
        {toastMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#0D0D10] bg-[#CDF22B] px-3.5 py-1.5 text-[11px] font-bold whitespace-nowrap text-[#0D0D10]"
          >
            {toastMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
