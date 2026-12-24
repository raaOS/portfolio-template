'use client';

import React, { useRef, useState, useSyncExternalStore } from 'react';
import { Eye, LogOut, Wifi, Database, Settings, Menu } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { mutate as mutateSWR } from 'swr';
import { useDataStatus } from '../hooks/useDataStatus';
import {
  DatabasePopout,
  NetworkPopout,
  SettingsPopout,
  UploadsPopout,
} from './status-popouts';
import { ChangePasswordModal } from '../components/ChangePasswordModal';
import { ActivityLogModal } from '../components/ActivityLogModal';
import {
  ClearCacheProgressModal,
  type ClearCacheProgressStep,
  type ClearCacheStepStatus,
} from '../components/ClearCacheProgressModal';
import { useToast } from '@/contexts/ToastContext';
import { useCsrfToken } from '@/hooks/useCsrfToken';
import { useBackgroundUpload } from '@/contexts/BackgroundUploadContext';
import { CloudUpload } from 'lucide-react';

interface AdminMenuBarProps {
  onLogout: () => Promise<void>;
  onBeforeNavigate?: () => Promise<boolean>;
  activeZoneLabel?: string | null;
  activeAppLabel?: string | null;
  templateLabel?: string | null;
  onOpenMobileNav?: () => void;
}

type OpenPopout = 'db' | 'net' | 'settings' | 'uploads' | null;

type ServerCacheStep = {
  name: string;
  status: 'cleared' | 'skipped' | 'error';
  detail: string;
  entriesCleared?: number;
};

type ClearCacheResponse = {
  success?: boolean;
  message?: string;
  details?: {
    serverMemory?: ServerCacheStep[];
    nextFilesystem?: ServerCacheStep[];
    cloudflareCdn?: ServerCacheStep;
  };
};

const CACHE_STEP_DEFINITIONS: Array<Pick<ClearCacheProgressStep, 'id' | 'label'>> = [
  { id: 'serverRequest', label: 'Hubungi server workspace' },
  { id: 'nextRevalidate', label: 'Revalidate cache Next.js' },
  { id: 'serverMemory', label: 'Clear in-memory cache service' },
  { id: 'nextFilesystem', label: 'Clear .next cache lokal' },
  { id: 'cloudflareCdn', label: 'Purge Cloudflare CDN/R2 edge' },
  { id: 'reactQuery', label: 'Clear React Query cache' },
  { id: 'swr', label: 'Clear SWR cache' },
  { id: 'browserCache', label: 'Clear browser Cache Storage' },
  { id: 'serviceWorker', label: 'Refresh service worker' },
  { id: 'uiRefresh', label: 'Refresh tampilan workspace' },
];

function createInitialCacheSteps(): ClearCacheProgressStep[] {
  return CACHE_STEP_DEFINITIONS.map((step) => ({
    ...step,
    status: 'pending',
  }));
}

function pause(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function mapServerStatus(status?: ServerCacheStep['status']): ClearCacheStepStatus {
  if (status === 'cleared') return 'done';
  if (status === 'skipped') return 'skipped';
  if (status === 'error') return 'error';
  return 'skipped';
}

function summarizeServerSteps(steps?: ServerCacheStep[]): {
  status: ClearCacheStepStatus;
  detail: string;
} {
  if (!steps || steps.length === 0) {
    return { status: 'skipped', detail: 'Tidak ada cache terdaftar di runtime ini.' };
  }

  const errored = steps.find((step) => step.status === 'error');
  if (errored) {
    return { status: 'error', detail: `${errored.name}: ${errored.detail}` };
  }

  const skipped = steps.every((step) => step.status === 'skipped');
  if (skipped) {
    return {
      status: 'skipped',
      detail: steps.map((step) => `${step.name}: ${step.detail}`).join(' | '),
    };
  }

  const entriesCleared = steps.reduce((sum, step) => sum + (step.entriesCleared ?? 0), 0);
  return {
    status: 'done',
    detail: `${entriesCleared} entry dibersihkan dari ${steps.length} cache service.`,
  };
}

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

export default function AdminMenuBar({
  onLogout,
  onBeforeNavigate,
  activeZoneLabel,
  activeAppLabel,
  templateLabel,
  onOpenMobileNav,
}: AdminMenuBarProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showError } = useToast();
  const csrfToken = useCsrfToken();
  const [openPopout, setOpenPopout] = useState<OpenPopout>(null);
  const dbAnchorRef = useRef<HTMLButtonElement | null>(null);
  const netAnchorRef = useRef<HTMLButtonElement | null>(null);
  const uploadsAnchorRef = useRef<HTMLButtonElement | null>(null);
  const settingsAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [showClearCacheProgress, setShowClearCacheProgress] = useState(false);
  const [cacheSteps, setCacheSteps] = useState<ClearCacheProgressStep[]>(createInitialCacheSteps);
  const [canCloseCacheProgress, setCanCloseCacheProgress] = useState(true);
  const [isClearingCache, setIsClearingCache] = useState(false);
  // Online status via `useSyncExternalStore` — pattern resmi React untuk
  // baca state browser-only (window/navigator) tanpa hydration mismatch.
  //
  // Server snapshot selalu `true` (asumsi online). Client snapshot baca
  // `navigator.onLine` saat render. Karena SSR menghasilkan markup
  // berdasarkan server snapshot, lalu hydration React akan PATCH ke
  // client snapshot di pass berikutnya tanpa warning — itu memang
  // semantic yang `useSyncExternalStore` enforce.
  //
  // Sebelumnya pakai `useState(() => navigator.onLine)` — initializer
  // jalan di server (return true) dan di client (return navigator.onLine).
  // Kalau client offline saat hydration, React lihat 'true' di SSR HTML
  // tapi 'false' di first render client → mismatch attribute (className
  // Wifi text-rose vs text-amber).
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );
  const { hasActiveUploads, totalProgress, tasks, removeTask } = useBackgroundUpload();
  const totalUploadCount = tasks.length;
  const completedUploadCount = tasks.filter((t) => t.status === 'complete').length;
  const erroredUploadCount = tasks.filter((t) => t.status === 'error').length;
  const inFlightUploadProgress = Math.round(totalProgress);
  // Icon color state: prioritas active > complete-recent > idle.
  // Hijau muncul saat ada task complete yang belum di-auto-remove (3 detik
  // window per context), kasih admin sinyal "selesai" tanpa harus buka popout.
  const hasRecentlyCompleted = !hasActiveUploads && tasks.some((t) => t.status === 'complete');
  const cloudIconColorClass = hasActiveUploads
    ? 'text-blue-500'
    : hasRecentlyCompleted
      ? 'text-emerald-500'
      : 'text-zinc-400';
  // Tooltip multi-line: list semua file dengan status individual.
  // Format: "filename — status (xx%)" plus statusDetail kalau ada
  // (mis. "Compressing 35% - ~12s remaining" dari WASM ffmpeg).
  // Plain text supaya kompatibel dengan native title attribute.
  const uploadTooltip = React.useMemo(() => {
    if (!tasks.length) return '';
    const header = `${completedUploadCount}/${totalUploadCount} done · ${inFlightUploadProgress}% rata-rata`;
    const rows = tasks.map((t) => {
      const pct = Math.round(t.progress);
      const label =
        t.status === 'complete'
          ? '✓ done'
          : t.status === 'error'
            ? `✗ error${t.error ? ` (${t.error})` : ''}`
            : t.statusDetail
              ? `${t.status} ${pct}% — ${t.statusDetail}`
              : `${t.status} ${pct}%`;
      return `• ${t.filename} — ${label}`;
    });
    return [header, '', ...rows].join('\n');
  }, [tasks, completedUploadCount, totalUploadCount, inFlightUploadProgress]);
  const {
    connectionStatus,
    serverStatus,
    latencyMs,
    lastCheckedAt,
    errorMessage,
    health,
    checkStatus,
  } = useDataStatus();

  const updateCacheStep = React.useCallback(
    (id: string, patch: Partial<ClearCacheProgressStep>) => {
      setCacheSteps((current) =>
        current.map((step) => (step.id === id ? { ...step, ...patch } : step))
      );
    },
    []
  );

  const markPendingCacheStepsAsSkipped = React.useCallback((detail: string) => {
    setCacheSteps((current) =>
      current.map((step) =>
        step.status === 'pending' ? { ...step, status: 'skipped', detail } : step
      )
    );
  }, []);

  const handleClearCache = async () => {
    if (isClearingCache) return;

    setIsClearingCache(true);
    setShowClearCacheProgress(true);
    setCanCloseCacheProgress(false);
    setCacheSteps(createInitialCacheSteps());

    try {
      updateCacheStep('serverRequest', {
        status: 'running',
        detail: 'Mengirim request ke /api/admin/clear-cache...',
      });

      const res = await fetch('/api/admin/clear-cache', {
        method: 'POST',
        headers: {
          'x-csrf-token': csrfToken || '',
        },
      });

      const data = (await res.json().catch(() => null)) as ClearCacheResponse | null;
      if (res.ok) {
        updateCacheStep('serverRequest', {
          status: 'done',
          detail: data?.message || 'Server menerima request clear cache.',
        });

        await pause(120);
        updateCacheStep('nextRevalidate', {
          status: 'done',
          detail: 'Route utama direvalidate dari server.',
        });

        await pause(120);
        const serverMemory = summarizeServerSteps(data?.details?.serverMemory);
        updateCacheStep('serverMemory', serverMemory);

        await pause(120);
        const nextFilesystem = summarizeServerSteps(data?.details?.nextFilesystem);
        updateCacheStep('nextFilesystem', nextFilesystem);

        await pause(120);
        const cdnStep = data?.details?.cloudflareCdn;
        updateCacheStep('cloudflareCdn', {
          status: mapServerStatus(cdnStep?.status),
          detail: cdnStep?.detail || 'Cloudflare CDN purge tidak tersedia.',
        });

        await pause(120);
        updateCacheStep('reactQuery', {
          status: 'running',
          detail: 'Menghapus cache TanStack Query di browser...',
        });
        queryClient.clear();
        updateCacheStep('reactQuery', {
          status: 'done',
          detail: 'React Query cache dikosongkan.',
        });

        await pause(120);
        updateCacheStep('swr', {
          status: 'running',
          detail: 'Menghapus cache SWR di browser...',
        });
        await mutateSWR(() => true, undefined, { revalidate: false });
        await mutateSWR('/api/admin/site-template');
        updateCacheStep('swr', {
          status: 'done',
          detail: 'SWR cache dikosongkan.',
        });

        await pause(120);
        updateCacheStep('browserCache', {
          status: 'running',
          detail: 'Menghapus Cache Storage browser...',
        });
        if ('caches' in window) {
          const cacheNames = await window.caches.keys();
          await Promise.all(cacheNames.map((cacheName) => window.caches.delete(cacheName)));
          updateCacheStep('browserCache', {
            status: 'done',
            detail: `${cacheNames.length} browser cache storage dihapus.`,
          });
        } else {
          updateCacheStep('browserCache', {
            status: 'skipped',
            detail: 'Browser tidak mendukung Cache Storage API.',
          });
        }

        await pause(120);
        updateCacheStep('serviceWorker', {
          status: 'running',
          detail: 'Meminta service worker refresh...',
        });
        if ('serviceWorker' in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          const results = await Promise.allSettled(
            registrations.map((registration) => registration.update())
          );
          const failed = results.filter((result) => result.status === 'rejected').length;
          updateCacheStep('serviceWorker', {
            status: failed > 0 ? 'error' : 'done',
            detail:
              failed > 0
                ? `${failed} service worker gagal di-refresh.`
                : `${registrations.length} service worker di-refresh.`,
          });
        } else {
          updateCacheStep('serviceWorker', {
            status: 'skipped',
            detail: 'Browser tidak memiliki service worker aktif.',
          });
        }

        await pause(120);
        updateCacheStep('uiRefresh', {
          status: 'running',
          detail: 'Memuat ulang data workspace dari server...',
        });
        router.refresh();
        updateCacheStep('uiRefresh', {
          status: 'done',
          detail: 'Workspace UI sudah diminta refresh.',
        });
      } else {
        updateCacheStep('serverRequest', {
          status: 'error',
          detail: data?.message || `Server menolak request (${res.status}).`,
        });
        markPendingCacheStepsAsSkipped('Dibatalkan karena request server gagal.');
        showError('Gagal membersihkan cache');
      }
    } catch (err) {
      console.error(err);
      updateCacheStep('serverRequest', {
        status: 'error',
        detail: err instanceof Error ? err.message : 'Terjadi kesalahan internal',
      });
      markPendingCacheStepsAsSkipped('Dibatalkan karena proses sebelumnya gagal.');
      showError('Terjadi kesalahan internal');
    } finally {
      setIsClearingCache(false);
      setCanCloseCacheProgress(true);
    }
  };

  const dbColorClass =
    connectionStatus === 'connected'
      ? 'text-emerald-600'
      : connectionStatus === 'checking'
        ? 'text-amber-600'
        : 'text-rose-600';

  const netColorClass =
    !isOnline || serverStatus === 'offline'
      ? 'text-rose-600'
      : serverStatus === 'checking' || serverStatus === 'degraded'
        ? 'text-amber-600'
        : 'text-emerald-600';

  const togglePopout = (which: Exclude<OpenPopout, null>) => {
    setOpenPopout((prev) => (prev === which ? null : which));
  };

  return (
    <header className="ws-topbar">
      <div className="ws-topbar-left">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="ws-icon-btn ws-menu-mobile"
            aria-label="Buka menu navigasi"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <div className="ws-breadcrumb" aria-label="Lokasi halaman">
          {activeZoneLabel && (
            <>
              <span className="ws-breadcrumb-zone">{activeZoneLabel}</span>
              <span className="ws-breadcrumb-sep" aria-hidden="true">
                /
              </span>
            </>
          )}
          <h1 className="ws-breadcrumb-title">{activeAppLabel || 'Workspace'}</h1>
        </div>

        {templateLabel && <span className="ws-topbar-template">{templateLabel}</span>}
      </div>

      <div className="ws-topbar-right">
        <button
          ref={dbAnchorRef}
          type="button"
          onClick={() => togglePopout('db')}
          className={`ws-icon-btn ${openPopout === 'db' ? 'ws-icon-btn-active' : ''}`}
          title="Status Cloudflare D1"
          aria-label="Status Cloudflare D1"
          aria-expanded={openPopout === 'db'}
        >
          <Database className={`h-4 w-4 ${dbColorClass}`} aria-hidden="true" />
        </button>

        <button
          ref={netAnchorRef}
          type="button"
          onClick={() => togglePopout('net')}
          className={`ws-icon-btn ${openPopout === 'net' ? 'ws-icon-btn-active' : ''}`}
          title="Status Jaringan"
          aria-label="Status Jaringan"
          aria-expanded={openPopout === 'net'}
        >
          <Wifi className={`h-4 w-4 ${netColorClass}`} aria-hidden="true" />
        </button>

        <button
          ref={uploadsAnchorRef}
          type="button"
          onClick={() => togglePopout('uploads')}
          className={`ws-icon-btn relative ${cloudIconColorClass} ${
            openPopout === 'uploads' ? 'ws-icon-btn-active' : ''
          }`}
          title={uploadTooltip || 'Background uploads — tidak ada task aktif'}
          aria-label={
            tasks.length === 0
              ? 'Background uploads, tidak ada tugas aktif'
              : `Uploads ${completedUploadCount} dari ${totalUploadCount} selesai${
                  erroredUploadCount > 0 ? `, ${erroredUploadCount} gagal` : ''
                }, rata-rata ${inFlightUploadProgress} persen`
          }
          aria-expanded={openPopout === 'uploads'}
        >
          <CloudUpload className="h-4 w-4" aria-hidden="true" />
          {erroredUploadCount > 0 && (
            <span
              className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-rose-500"
              aria-hidden="true"
            />
          )}
        </button>

        <span className="ws-topbar-divider" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            void (async () => {
              if (onBeforeNavigate && !(await onBeforeNavigate())) return;
              router.push('/');
            })();
          }}
          className="ws-icon-btn"
          title="Lihat Website"
          aria-label="Lihat Website"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          ref={settingsAnchorRef}
          type="button"
          onClick={() => togglePopout('settings')}
          className={`ws-icon-btn ${openPopout === 'settings' ? 'ws-icon-btn-active' : ''}`}
          title="Pengaturan"
          aria-label="Pengaturan"
          aria-expanded={openPopout === 'settings'}
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            void (async () => {
              if (onBeforeNavigate && !(await onBeforeNavigate())) return;
              await onLogout();
            })();
          }}
          className="ws-icon-btn ws-icon-btn-danger"
          title="Keluar"
          aria-label="Keluar"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <DatabasePopout
        isOpen={openPopout === 'db'}
        onClose={() => setOpenPopout(null)}
        anchorRef={dbAnchorRef}
        status={connectionStatus}
        latencyMs={health?.databaseLatencyMs ?? null}
        apiLatencyMs={latencyMs}
        backend={health?.databaseBackend ?? null}
        lastCheckedAt={lastCheckedAt}
        errorMessage={connectionStatus === 'connected' ? null : errorMessage}
        onRefresh={() => void checkStatus()}
      />
      <NetworkPopout
        isOpen={openPopout === 'net'}
        onClose={() => setOpenPopout(null)}
        anchorRef={netAnchorRef}
        browserOnline={isOnline}
        serverStatus={serverStatus}
        latencyMs={latencyMs}
        lastCheckedAt={lastCheckedAt}
        errorMessage={serverStatus === 'online' ? null : errorMessage}
      />
      <UploadsPopout
        isOpen={openPopout === 'uploads'}
        onClose={() => setOpenPopout(null)}
        anchorRef={uploadsAnchorRef}
        tasks={tasks}
        totalProgress={totalProgress}
        onRemoveTask={removeTask}
      />

      <SettingsPopout
        isOpen={openPopout === 'settings'}
        onClose={() => setOpenPopout(null)}
        anchorRef={settingsAnchorRef}
        onOpenPasswordModal={() => setShowPasswordModal(true)}
        onClearCache={handleClearCache}
        onOpenActivityLog={() => setShowActivityLog(true)}
        isClearingCache={isClearingCache}
      />

      <ChangePasswordModal isOpen={showPasswordModal} onClose={() => setShowPasswordModal(false)} />
      <ActivityLogModal isOpen={showActivityLog} onClose={() => setShowActivityLog(false)} />
      <ClearCacheProgressModal
        isOpen={showClearCacheProgress}
        steps={cacheSteps}
        canClose={canCloseCacheProgress}
        onClose={() => setShowClearCacheProgress(false)}
      />
    </header>
  );
}
