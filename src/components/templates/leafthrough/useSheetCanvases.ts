'use client';

import { useEffect, useState, type RefObject } from 'react';
import { MAGAZINE_PAGE_HEIGHT, MAGAZINE_PAGE_WIDTH } from '@/types/magazine';

/** Tunggu satu <img> benar-benar siap dilukis (bukan hanya `complete`). */
async function waitForImage(image: HTMLImageElement) {
  if (!image.complete) {
    await new Promise<void>((resolve) => {
      image.addEventListener('load', () => resolve(), { once: true });
      image.addEventListener('error', () => resolve(), { once: true });
    });
  }
  try {
    await image.decode();
  } catch {
    /* gambar gagal dimuat — lanjutkan supaya halaman tidak menggantung */
  }
}

const withTimeout = (promise: Promise<unknown>, ms: number) =>
  Promise.race([promise, new Promise<void>((resolve) => setTimeout(resolve, ms))]);

async function canvasToSrc(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(resolve, 'image/webp', 0.92);
    } else {
      resolve(null);
    }
  });

  if (blob) {
    return URL.createObjectURL(blob);
  }
  return canvas.toDataURL('image/png');
}

function revokeUrls(urls: string[]) {
  for (const url of urls) {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Rasterisasi halaman `.lt-sheet` off-screen menjadi Blob URL (`image/webp`
 * q=0.92) lalu segera mengosongkan canvas agar memori browser tetap ringan
 * hingga 24 halaman.
 */
export function useSheetCanvases(
  hostRef: RefObject<HTMLDivElement | null>,
  sheetCount: number,
  revisionKey: string | number = 0,
  enabled = true
) {
  const [pageUrls, setPageUrls] = useState<string[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: sheetCount });
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const createdUrls: string[] = [];

    void (async () => {
      try {
        setError(null);
        setPageUrls([]);
        setProgress({ done: 0, total: sheetCount });

        await withTimeout(document.fonts.ready, 3000);
        const sheets = Array.from(host.querySelectorAll<HTMLElement>('.lt-sheet'));
        if (!sheets.length || cancelled) return;

        await withTimeout(
          Promise.all(
            sheets.flatMap((sheet) =>
              Array.from(sheet.querySelectorAll('img')).map(waitForImage)
            )
          ),
          6000
        );
        if (cancelled) return;

        const { toCanvas } = await import('html-to-image');
        const rendered: string[] = [];

        for (const sheet of sheets) {
          const canvas = await toCanvas(sheet, {
            width: MAGAZINE_PAGE_WIDTH,
            height: MAGAZINE_PAGE_HEIGHT,
            pixelRatio: 1,
            backgroundColor: '#f4f0e6',
            skipFonts: true,
          });
          if (cancelled) {
            canvas.width = 0;
            canvas.height = 0;
            revokeUrls(createdUrls);
            return;
          }
          const src = await canvasToSrc(canvas);
          canvas.width = 0;
          canvas.height = 0;

          if (src.startsWith('blob:')) createdUrls.push(src);
          rendered.push(src);
          setProgress({ done: rendered.length, total: sheets.length });
        }

        if (!cancelled) {
          setPageUrls(rendered);
        } else {
          revokeUrls(createdUrls);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('[LeafThrough] Gagal merasterisasi halaman:', err);
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'Gagal merasterisasi halaman majalah.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      revokeUrls(createdUrls);
    };
  }, [enabled, hostRef, retryNonce, revisionKey, sheetCount]);

  return {
    pageUrls,
    progress,
    error,
    retry: () => setRetryNonce((n) => n + 1),
  };
}
