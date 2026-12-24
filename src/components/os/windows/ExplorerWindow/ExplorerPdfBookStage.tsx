'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import {
  LeafThrough,
  type LeafThroughHandle,
  type PageChangeDetail,
} from 'leafthrough/react';

export interface PdfBookPage {
  src: string;
  alt: string;
  text?: string;
}

interface ExplorerPdfBookStageProps {
  pages: PdfBookPage[];
  title: string;
  pageAspect: number;
  currentPage: number;
  navSignal: { seq: number; action: 'prev' | 'next' | 'goto'; targetPage?: number };
  onPageChange: (pageIndex: number, visiblePages: number[]) => void;
}

/**
 * Tahap 3D Mode Buku untuk PDF menggunakan mesin `leafthrough/react`
 * yang sama dengan template demo Majalah.
 * `layout="auto"`: 2 halaman berdampingan di Desktop/Tablet, otomatis 1 halaman
 * dengan efek lipatan ke belakang di HP.
 */
export default function ExplorerPdfBookStage({
  pages,
  title,
  pageAspect,
  currentPage,
  navSignal,
  onPageChange,
}: ExplorerPdfBookStageProps) {
  const readerRef = useRef<LeafThroughHandle>(null);
  const lastSeqRef = useRef(0);

  useEffect(() => {
    if (navSignal.seq === 0 || navSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = navSignal.seq;
    if (navSignal.action === 'prev') {
      readerRef.current?.prev();
    } else if (navSignal.action === 'next') {
      readerRef.current?.next();
    } else if (navSignal.action === 'goto' && typeof navSignal.targetPage === 'number') {
      readerRef.current?.goTo(navSignal.targetPage);
    }
  }, [navSignal]);

  // Sinkronkan halaman awal saat baru masuk Mode Buku.
  const initialPageRef = useRef(currentPage);
  useEffect(() => {
    if (initialPageRef.current > 0) {
      const timer = window.setTimeout(() => {
        readerRef.current?.goTo(initialPageRef.current);
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const readerPages = useMemo(() => pages, [pages]);

  const handleDetail = (detail: PageChangeDetail) => {
    onPageChange(
      detail.page,
      Array.isArray(detail.visiblePages) && detail.visiblePages.length > 0
        ? detail.visiblePages
        : [detail.page]
    );
  };

  return (
    <div
      data-no-window-drag
      className="flex h-full min-h-0 w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_55%_45%,#fffdf8_0%,#f2eee6_72%,#e9e3d7_100%)] p-3 sm:p-4"
    >
      <div className="flex min-h-0 w-full max-w-[960px] flex-1 items-center justify-center">
        <LeafThrough
          ref={readerRef}
          className="block h-full w-full max-w-[920px]"
          pages={readerPages}
          label={`Mode Buku PDF ${title}`}
          layout="auto"
          pageAspect={pageAspect}
          paper={{
            grain: true,
            grainStrength: 0.06,
            backColor: '#f7f5f0',
            metalness: 0.03,
            roughness: 0.76,
            inkGloss: 0.14,
          }}
          lighting={{
            ambient: { sky: '#ffffff', ground: '#efe7d6', intensity: 1.9 },
          }}
          onPageChange={handleDetail}
        />
      </div>
      <p className="mt-2 shrink-0 text-[11px] text-slate-500">
        Tarik sudut halaman atau klik panah untuk membalik halaman
      </p>
    </div>
  );
}
