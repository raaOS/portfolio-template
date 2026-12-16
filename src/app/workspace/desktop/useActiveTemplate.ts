'use client';

import { useCallback, useSyncExternalStore } from 'react';
import useSWR from 'swr';
import { OWNER_DEPLOYMENT } from './registry';
import {
  isWorkspaceViewKey,
  type ActiveTemplateKey,
  type WorkspaceViewKey,
} from './templateScope';

/**
 * Template aktif deployment ini (`sites.active_template_key`) + template yang
 * sedang dikelola di Workspace. Satu request dibagi semua pemakai
 * (useAdminDesktop, WindowContentRenderer, AdminMenuBar) lewat cache SWR.
 *
 * - Klien: `viewTemplate` selalu = `activeTemplate`.
 * - Owner: boleh memilih template lain lewat menubar untuk menyiapkan konten.
 *   Pilihan disimpan di localStorage browser ini saja — TIDAK mengubah
 *   template aktif situs.
 *
 * FAIL-OPEN: bila endpoint gagal / belum termuat → `null` = SEMUA app tampil.
 */
interface SiteTemplateResponse {
  success: boolean;
  activeTemplateKey: ActiveTemplateKey | null;
}

const fetcher = async (url: string): Promise<SiteTemplateResponse> => {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Gagal memuat template aktif');
  return res.json();
};

const VIEW_STORAGE_KEY = 'workspace:view-template';
const viewListeners = new Set<() => void>();

function readViewOverride(): WorkspaceViewKey | null {
  if (!OWNER_DEPLOYMENT || typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return isWorkspaceViewKey(value) ? value : null;
  } catch {
    return null;
  }
}

function subscribeView(listener: () => void) {
  viewListeners.add(listener);
  return () => {
    viewListeners.delete(listener);
  };
}

function writeViewOverride(value: WorkspaceViewKey | null) {
  try {
    if (value) window.localStorage.setItem(VIEW_STORAGE_KEY, value);
    else window.localStorage.removeItem(VIEW_STORAGE_KEY);
  } catch {
    // Storage diblokir (mode privat) — pilihan hanya berlaku sampai reload.
  }
  viewListeners.forEach((listener) => listener());
}

export function useActiveTemplate(): {
  activeTemplate: ActiveTemplateKey | null;
  viewTemplate: WorkspaceViewKey | null;
  setViewTemplate: (value: WorkspaceViewKey) => void;
  isLoaded: boolean;
} {
  const { data } = useSWR<SiteTemplateResponse>('/api/admin/site-template', fetcher, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
    shouldRetryOnError: false,
  });
  const override = useSyncExternalStore(subscribeView, readViewOverride, () => null);
  const activeTemplate = data?.activeTemplateKey ?? null;

  const setViewTemplate = useCallback(
    (value: WorkspaceViewKey) => {
      if (!OWNER_DEPLOYMENT) return;
      // Kembali ke template aktif = hapus override.
      writeViewOverride(value === activeTemplate ? null : value);
    },
    [activeTemplate]
  );

  return {
    activeTemplate,
    viewTemplate: override ?? activeTemplate,
    setViewTemplate,
    isLoaded: data !== undefined,
  };
}
