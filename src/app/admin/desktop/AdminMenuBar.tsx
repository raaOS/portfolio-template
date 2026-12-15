'use client';

import React, { useRef, useState } from 'react';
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
} from '../components/ClearCacheProgressModal';
import { useToast } from '@/contexts/ToastContext';
import { useCsrfToken } from '@/hooks/useCsrfToken';
import { useBackgroundUpload } from '@/contexts/BackgroundUploadContext';
import {
  createInitialCacheSteps,
  mapServerStatus,
  pause,
  summarizeServerSteps,
  type ClearCacheResponse,
} from './adminMenuBar/cacheClear';
import { useOnlineStatus } from './adminMenuBar/useOnlineStatus';
import {
  AdminMenuBarStatusButtons,
  type OpenPopout,
} from './adminMenuBar/AdminMenuBarStatusButtons';

interface AdminMenuBarProps {
  onLogout: () => Promise<void>;
}

export default function AdminMenuBar({ onLogout }: AdminMenuBarProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showError } = useToast();
  const csrfToken = useCsrfToken();
  const [time, setTime] = useState('');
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
  const isOnline = useOnlineStatus();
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
          detail: 'Memuat ulang data admin dari server...',
        });
        router.refresh();
        updateCacheStep('uiRefresh', {
          status: 'done',
          detail: 'Admin UI sudah diminta refresh.',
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

  React.useEffect(() => {
    const update = () => {
      setTime(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    };
    update();
    const interval = setInterval(update, 30_000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const dbColorClass =
    connectionStatus === 'connected'
      ? 'text-emerald-500'
      : connectionStatus === 'checking'
        ? 'text-amber-500'
        : 'text-rose-500';

  const netColorClass =
    !isOnline || serverStatus === 'offline'
      ? 'text-rose-500'
      : serverStatus === 'checking' || serverStatus === 'degraded'
        ? 'text-amber-500'
        : 'text-emerald-500';

  const togglePopout = (which: Exclude<OpenPopout, null>) => {
    setOpenPopout((prev) => (prev === which ? null : which));
  };

  return (
    <header className="admin-menubar">
      <div className="admin-menubar-left">
        <span className="admin-menubar-logo">◆</span>
        <span className="admin-menubar-title">Portfolio Admin</span>
      </div>

      <div className="admin-menubar-right">
        <AdminMenuBarStatusButtons
          openPopout={openPopout}
          onToggle={togglePopout}
          dbAnchorRef={dbAnchorRef}
          netAnchorRef={netAnchorRef}
          uploadsAnchorRef={uploadsAnchorRef}
          settingsAnchorRef={settingsAnchorRef}
          dbColorClass={dbColorClass}
          netColorClass={netColorClass}
          cloudIconColorClass={cloudIconColorClass}
          uploadTooltip={uploadTooltip}
          taskCount={tasks.length}
          completedUploadCount={completedUploadCount}
          totalUploadCount={totalUploadCount}
          erroredUploadCount={erroredUploadCount}
          inFlightUploadProgress={inFlightUploadProgress}
          hasActiveUploads={hasActiveUploads}
          time={time}
          onShowWebsite={() => router.push('/')}
          onLogout={() => void onLogout()}
        />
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
