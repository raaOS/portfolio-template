'use client';

import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 768;

export interface IsMobileState {
  isMobile: boolean;
  /** True setelah matchMedia dievaluasi di klien (mencegah auto-select desktop di ponsel). */
  ready: boolean;
}

/**
 * Breakpoint yang sama dengan drawer sidebar shell admin (`<= 768px`).
 * SSR merender desktop (false) dengan `ready=false`, lalu effect menyesuaikan.
 */
export function useIsMobile(): IsMobileState {
  const [state, setState] = useState<IsMobileState>({ isMobile: false, ready: false });

  useEffect(() => {
    const query = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
    const update = () => {
      setState((previous) => {
        const isMobile = query.matches;
        if (previous.ready && previous.isMobile === isMobile) return previous;
        return { isMobile, ready: true };
      });
    };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return state;
}
