'use client';

import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};
const getServerEmbedded = () => false;

function getClientEmbedded(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

/** Deteksi SSR-safe apakah halaman berjalan di dalam iframe (mis. demo live storefront). */
export function useIsEmbedded(): boolean {
  return useSyncExternalStore(emptySubscribe, getClientEmbedded, getServerEmbedded);
}
