'use client';

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import useSWR from 'swr';
import { DEFAULT_SITE_URL } from '@/lib/constants';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { OWNER_DEPLOYMENT } from './registry';
import {
  TEMPLATE_KEYS,
  isTemplateKey,
  isWorkspaceViewKey,
  type ActiveTemplateKey,
  type WorkspaceViewKey,
} from './templateScope';

/**
 * Template aktif deployment ini (`sites.active_template_key`) + template yang
 * sedang dikelola di Workspace. Satu request dibagi semua pemakai
 * (useAdminDesktop, WindowContentRenderer, AdminMenuBar) lewat cache SWR.
 *
 * - Owner: boleh melihat semua template + Sistem Owner.
 * - Klien: hanya boleh melihat & mengaktifkan template yang tercatat dimiliki
 *   (`ownedTemplates` dari `site_template_entitlements`). Pilihan `viewTemplate`
 *   disimpan di localStorage browser untuk pratinjau/persiapan; pengaktifan ke
 *   website publik memanggil `PATCH /api/admin/site-template`.
 *
 * FAIL-OPEN untuk bacaan: bila endpoint gagal / belum termuat → `null` = SEMUA app tampil.
 */
export interface SiteTemplateUpsell {
  pricingUrl: string;
  whatsappNumber: string;
}

interface SiteTemplateResponse {
  success: boolean;
  activeTemplateKey: ActiveTemplateKey | null;
  ownedTemplates?: ActiveTemplateKey[];
  upsell?: SiteTemplateUpsell;
}

const DEFAULT_UPSELL: SiteTemplateUpsell = {
  pricingUrl: `${DEFAULT_SITE_URL}/harga`,
  whatsappNumber: '',
};

const fetcher = async (url: string): Promise<SiteTemplateResponse> => {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Gagal memuat template aktif');
  return res.json();
};

const VIEW_STORAGE_KEY = 'workspace:view-template';
const viewListeners = new Set<() => void>();

function readViewOverride(): WorkspaceViewKey | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (!value) return null;
    if (OWNER_DEPLOYMENT) {
      return isWorkspaceViewKey(value) ? value : null;
    }
    return isTemplateKey(value) ? value : null;
  } catch {
    return null;
  }
}

function subscribeView(listener: () => void) {
  viewListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      viewListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === VIEW_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    viewListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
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
  ownedTemplates: ActiveTemplateKey[];
  lockedTemplates: ActiveTemplateKey[];
  upsell: SiteTemplateUpsell;
  setViewTemplate: (value: WorkspaceViewKey) => void;
  activateTemplate: (
    templateKey: ActiveTemplateKey,
    csrfToken?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  isActivating: boolean;
  isLoaded: boolean;
} {
  const { data, error, isLoading, mutate } = useSWR<SiteTemplateResponse>(
    '/api/admin/site-template',
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      shouldRetryOnError: false,
    }
  );
  const override = useSyncExternalStore(subscribeView, readViewOverride, () => null);
  const [isActivating, setIsActivating] = useState(false);
  const activatingRef = useRef(false);

  const activeTemplate = data?.activeTemplateKey ?? null;

  const ownedTemplates = useMemo<ActiveTemplateKey[]>(() => {
    if (OWNER_DEPLOYMENT) return [...TEMPLATE_KEYS];
    const valid = new Set<ActiveTemplateKey>();
    for (const item of data?.ownedTemplates ?? []) {
      if (isTemplateKey(item)) valid.add(item);
    }
    if (activeTemplate && isTemplateKey(activeTemplate)) {
      valid.add(activeTemplate);
    }
    return TEMPLATE_KEYS.filter((key) => valid.has(key));
  }, [activeTemplate, data?.ownedTemplates]);

  const lockedTemplates = useMemo<ActiveTemplateKey[]>(() => {
    if (OWNER_DEPLOYMENT) return [];
    const ownedSet = new Set(ownedTemplates);
    return TEMPLATE_KEYS.filter((key) => !ownedSet.has(key));
  }, [ownedTemplates]);

  const upsell = data?.upsell ?? DEFAULT_UPSELL;

  // Penjagaan ketat sisi klien: bila localStorage dimanipulasi ke template yang
  // tidak dimiliki, viewTemplate langsung jatuh kembali ke activeTemplate.
  const validatedOverride = useMemo<WorkspaceViewKey | null>(() => {
    if (!override) return null;
    if (OWNER_DEPLOYMENT) return override;
    if (isTemplateKey(override) && ownedTemplates.includes(override)) {
      return override;
    }
    return null;
  }, [override, ownedTemplates]);

  const setViewTemplate = useCallback(
    (value: WorkspaceViewKey) => {
      if (!OWNER_DEPLOYMENT) {
        if (!isTemplateKey(value) || !ownedTemplates.includes(value)) return;
      }
      // Kembali ke template aktif = hapus override.
      writeViewOverride(value === activeTemplate ? null : value);
    },
    [activeTemplate, ownedTemplates]
  );

  const activateTemplate = useCallback(
    async (
      templateKey: ActiveTemplateKey,
      csrfToken = ''
    ): Promise<{ ok: boolean; error?: string }> => {
      if (activatingRef.current) {
        return { ok: false, error: 'Aktivasi sedang berjalan.' };
      }
      if (!isTemplateKey(templateKey)) {
        return { ok: false, error: 'Template tidak dikenal.' };
      }
      if (!OWNER_DEPLOYMENT && !ownedTemplates.includes(templateKey)) {
        return { ok: false, error: 'Template ini belum termasuk dalam paket situs Anda.' };
      }

      activatingRef.current = true;
      setIsActivating(true);
      try {
        const token = getWritableCsrfToken(csrfToken);
        const res = await fetch('/api/admin/site-template', {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'x-csrf-token': token } : {}),
          },
          body: JSON.stringify({ templateKey }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
        };

        if (!res.ok || !payload.success) {
          return {
            ok: false,
            error: payload.error || `Gagal mengaktifkan template (HTTP ${res.status}).`,
          };
        }

        writeViewOverride(null);
        await mutate();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mengaktifkan template.',
        };
      } finally {
        activatingRef.current = false;
        setIsActivating(false);
      }
    },
    [mutate, ownedTemplates]
  );

  return {
    activeTemplate,
    viewTemplate: validatedOverride ?? activeTemplate,
    ownedTemplates,
    lockedTemplates,
    upsell,
    setViewTemplate,
    activateTemplate,
    isActivating,
    isLoaded: data !== undefined || error !== undefined || !isLoading,
  };
}
