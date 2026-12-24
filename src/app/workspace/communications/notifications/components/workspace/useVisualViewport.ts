'use client';

import { useEffect, useState, type CSSProperties } from 'react';

export interface VisualViewportBox {
  height: number | null;
  offsetTop: number;
}

const CLOSED_BOX: VisualViewportBox = { height: null, offsetTop: 0 };

/**
 * Mengikuti `window.visualViewport` pada layar sempit (`<= 768px`, breakpoint
 * shell workspace). Dipakai agar composer / bottom sheet tetap berada di atas
 * keyboard virtual iOS/Android dan tidak tertutup toolbar dinamis.
 */
export function useVisualViewport(active = true): VisualViewportBox {
  const [box, setBox] = useState<VisualViewportBox>(CLOSED_BOX);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const viewport = window.visualViewport;
    if (!viewport) return;

    const mobileQuery = window.matchMedia('(max-width: 768px)');
    const update = () => {
      if (!mobileQuery.matches) {
        setBox((previous) =>
          previous.height === null && previous.offsetTop === 0 ? previous : CLOSED_BOX
        );
        return;
      }
      const height = Math.round(viewport.height);
      const offsetTop = Math.round(viewport.offsetTop);
      setBox((previous) =>
        previous.height === height && previous.offsetTop === offsetTop
          ? previous
          : { height, offsetTop }
      );
    };

    const initialTimer = window.setTimeout(update, 0);
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    mobileQuery.addEventListener('change', update);

    return () => {
      window.clearTimeout(initialTimer);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      mobileQuery.removeEventListener('change', update);
    };
  }, [active]);

  return box.height !== null ? box : CLOSED_BOX;
}

export function visualViewportStyle(box: VisualViewportBox): CSSProperties | undefined {
  if (box.height === null) return undefined;
  return {
    top: box.offsetTop,
    height: box.height,
    bottom: 'auto',
  };
}
