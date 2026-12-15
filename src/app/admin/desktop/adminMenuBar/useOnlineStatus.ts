// Status online browser yang SSR-safe (tanpa hydration mismatch).
// Dipindah apa adanya dari `AdminMenuBar.tsx`.

import { useSyncExternalStore } from 'react';

// SSR-safe online status helpers untuk `useSyncExternalStore`.
//
// Kenapa pattern ini, bukan `useState(() => navigator.onLine)`?
// useState initializer tetap dijalankan di server (typeof navigator
// undefined → return true) DAN di client. Kalau client offline saat
// hydration, snapshot client (false) ≠ snapshot server (true) → React
// emit "hydration mismatch" warning untuk attribute className yang
// di-derive dari `isOnline` (mis. `text-rose-500` vs `text-amber-500`
// di icon Wifi).
//
// `useSyncExternalStore` resmi dari React khusus untuk kasus ini:
// snapshot server konstan (`true`), snapshot client bisa beda — React
// akan PATCH client state setelah hydration tanpa mismatch warning.
function subscribeOnline(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

function getOnlineServerSnapshot() {
  return true;
}

export function useOnlineStatus() {
  return useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot);
}
