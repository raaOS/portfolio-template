// ═══════════════════════════════════════════════════════════════════
// SECTION MAP (WallpaperManager.tsx)
// L1-40:    Imports, types
// L40-60:   readStoredProfile + buildOptimizedUrl helpers (re-export)
// L60-260:  WallpaperManager component — state, FFmpeg init, profile selector
// L260-480: handleFileDrop, handleSetActive, handleDelete — wallpaper CRUD
// L480-620: JSX render — grid + upload zone
// Modul pendamping (folder `wallpaper/`):
//   - wallpaperUploadConfig.ts   → konstanta, helper murni, validasi file
//   - WallpaperEncodeSettings.tsx → slider blur + pilihan kualitas
//   - WallpaperUploadZone.tsx     → dropzone upload
// ═══════════════════════════════════════════════════════════════════
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WallpaperConfig, Wallpaper } from '@/types/about';
import type { AboutData } from '@/types/about';
import {
  useBackgroundUpload,
  type WallpaperUploadProfile,
} from '@/contexts/BackgroundUploadContext';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useQueryClient } from '@tanstack/react-query';
import { ADMIN_QUERY_KEYS } from '@/app/admin/lib/adminQueries';
import { mutate as swrMutate } from 'swr';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { extractStoragePath, isVideoLink } from '@/lib/media';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';
import WallpaperCard from './WallpaperCard';
import {
  PROFILE_STORAGE_KEY,
  buildOptimizedUrl,
  PREVIEW_WIDTH,
  PREVIEW_HEIGHT,
  readStoredProfile,
  validateWallpaperFiles,
} from './wallpaper/wallpaperUploadConfig';
import { WallpaperEncodeSettings } from './wallpaper/WallpaperEncodeSettings';
import { WallpaperUploadZone } from './wallpaper/WallpaperUploadZone';

interface WallpaperManagerProps {
  data?: WallpaperConfig;
  onUpdate: (data: WallpaperConfig) => void;
  /**
   * True selama fetch awal `/api/about` belum selesai (atau saat React
   * Query masih menampilkan placeholder synthetic). Saat ini WallpaperManager
   * menampilkan skeleton, bukan langsung render `data` yang isinya fallback
   * dari `src/data/about.json` (yang sering tidak sinkron dengan D1).
   *
   * Tanpa flag ini, user pertama kali masuk halaman akan melihat satu
   * wallpaper dummy dari fallback lokal, lalu baru-baru kemudian wallpaper
   * dari D1 muncul — yang membuat tampilan kosong/aneh sebelum refresh.
   */
  isLoading?: boolean;
}

type WallpaperCollectionMutation =
  | { action: 'remove'; id: string }
  | { action: 'setActive'; id: string };

interface WallpaperCollectionResponse {
  success?: boolean;
  data?: AboutData;
  error?: string;
  details?: string;
}

export default function WallpaperManager({
  data,
  onUpdate,
  isLoading = false,
}: WallpaperManagerProps) {
  const { csrfToken } = useAdminAuth();
  const { confirm } = useConfirm();
  const { showError, showSuccess } = useToast();
  // No more hard-coded "default"/"minimal" wallpapers. The collection starts
  // empty; the public site has its own DEFAULT_WALLPAPER_URL fallback baked
  // into the bundle (see `os/utils/zIndexLayers.ts`), so visitors always see
  // *something* even when this list is empty.
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(data?.collection || []);
  const [activeId, setActiveId] = useState<string>(
    data?.activeWallpaperId || (data?.collection?.[0]?.id ?? '')
  );
  // Local state for blur — only saves to database on pointer/mouse up (not every keystroke)
  const [blurValue, setBlurValue] = useState<number>(data?.blur || 0);
  // Encode profile untuk wallpaper upload. Persisted di localStorage
  // supaya pilihan admin (mis. monitor 4K → Ultra) bertahan lintas
  // session. Default: 'high' (1440p).
  const [uploadProfile, setUploadProfile] = useState<WallpaperUploadProfile>(() =>
    readStoredProfile()
  );
  const handleProfileChange = useCallback((next: WallpaperUploadProfile) => {
    setUploadProfile(next);
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(PROFILE_STORAGE_KEY, next);
      }
    } catch {
      // Quota / private mode — preference cuma berlaku untuk session ini.
    }
  }, []);
  const { enqueueWallpaperUpload, hasActiveUploads } = useBackgroundUpload();

  // Track wallpaper card mana yang user hover/active untuk lazy-play video.
  // Tanpa ini semua video di-autoplay → bandwidth habis & preview gambar
  // lain ikut antri.
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rename UI state. `renamingId` toggles a card into edit mode and
  // `renameDraft` is the in-progress text. We commit on Enter / blur and
  // revert on Escape so accidental clicks don't wipe a name.
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [startTimeDraft, setStartTimeDraft] = useState<string>('');
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  // Sync local state from props using the React-recommended
  // derived-state-during-render pattern.
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  //
  // Pakai `lastData` marker untuk mendeteksi identity change pada
  // `data`. Ketika React Query mengubah snapshot (mis. setelah upload
  // baru selesai), reference berubah → kita re-sync local state ke
  // value baru, lalu update marker. Ini SATU render extra per
  // perubahan eksternal, bukan loop.
  //
  // Catatan: jangan pindahkan ke useEffect — react-hooks v6+ rule
  // `set-state-in-effect` melarang setState di dalam effect untuk
  // kasus sync-from-props seperti ini.
  const [lastData, setLastData] = useState(data);
  if (data && data !== lastData) {
    if (data.collection && data.collection.length > 0) {
      setWallpapers(data.collection);
      setActiveId(data.activeWallpaperId || data.collection[0].id);
    } else {
      setWallpapers([]);
      setActiveId('');
    }
    setBlurValue(data.blur ?? 0);
    setLastData(data);
  }

  // ── Self-healing posterUrl backfill ─────────────────────────────
  //
  // Why this is here:
  //   Older wallpaper entries (pre-poster-field, restored backups,
  //   or legacy `.webp` poster era) often have `posterUrl` undefined
  //   in D1. At runtime, `DesktopBackground` works around that by
  //   probing `<base>.jpg` then `<base>.webp` — costs one 404 RTT
  //   per cold load when the answer is `.webp`.
  //
  //   Rather than ask the user to remember running a CLI script, we
  //   trigger the backfill transparently when they open the
  //   appearance panel. The endpoint is admin-only, idempotent, and
  //   no-op when nothing needs healing — so calling it on every
  //   panel mount is cheap. Effect deps tied to the actual collection
  //   shape so re-runs only happen when the data they would inspect
  //   actually changed.
  //
  //   Failure mode: any error is swallowed. We never block the UI
  //   on this; the user can still manage wallpapers normally even
  //   if the backfill HTTP call fails.
  const queryClient = useQueryClient();
  // Fingerprint = entries that would be candidates for backfill.
  // If none is missing posterUrl, the value collapses to '' and the
  // effect's dependency stays stable across re-renders.
  //
  // Computed inline (no useMemo) because the React Compiler
  // optimizes plain reads automatically and the lint rule
  // `react-hooks/preserve-manual-memoization` rejects manual memo
  // for derived values like this.
  const collectionFingerprint = (data?.collection || [])
    .filter((w) => !w.posterUrl && w.url)
    .map((w) => w.id)
    .join('|');

  const lastHealedFingerprintRef = useRef<string | null>(null);

  useEffect(() => {
    if (!collectionFingerprint) return;
    if (lastHealedFingerprintRef.current === collectionFingerprint) return;

    let cancelled = false;
    const controller = new AbortController();
    lastHealedFingerprintRef.current = collectionFingerprint;

    (async () => {
      try {
        const res = await fetch('/api/admin/wallpaper-poster-backfill', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': csrfToken || '',
          },
          // No body — endpoint reads everything it needs from D1.
          body: '{}',
          signal: controller.signal,
        });

        if (!res.ok) {
          // Non-200: log once and bail. Don't show user-facing error
          // since this is a background self-heal, not an action they
          // initiated.
          console.warn(`[WallpaperManager] poster backfill returned ${res.status}, skipping`);
          return;
        }

        const body = (await res.json().catch(() => null)) as {
          success?: boolean;
          result?: { backfilled: number };
        } | null;

        if (cancelled) return;
        if (!body?.success) return;
        const backfilled = body.result?.backfilled ?? 0;
        if (backfilled === 0) return;

        // Endpoint wrote new posterUrl values to D1. Refresh the
        // about cache so the next render of any consumer (this
        // panel, the public site after revalidation) sees the
        // healed entries. We refetch instead of merging by hand
        // because the endpoint did not return the full new
        // AboutData snapshot.
        const refreshRes = await fetch('/api/about?fresh=true', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!refreshRes.ok) return;
        const refreshed = (await refreshRes.json()) as AboutData;
        if (cancelled) return;

        queryClient.setQueryData(ADMIN_QUERY_KEYS.about, refreshed);
        await swrMutate('/api/about', refreshed, { revalidate: false });
      } catch (e) {
        // AbortError on unmount is expected — quietly ignore.
        if ((e as { name?: string })?.name === 'AbortError') return;
        console.warn('[WallpaperManager] poster backfill self-heal failed:', e);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [collectionFingerprint, csrfToken, queryClient]);

  const persistWallpaperCollectionAction = useCallback(
    async (payload: WallpaperCollectionMutation) => {
      const token = getWritableCsrfToken(csrfToken);
      const res = await fetch('/api/about/wallpaper-collection', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => null)) as WallpaperCollectionResponse | null;
      if (!res.ok || !body?.success) {
        throw new Error(
          body?.error || body?.details || `Failed to update wallpaper collection (${res.status})`
        );
      }

      if (body.data) {
        queryClient.setQueryData(ADMIN_QUERY_KEYS.about, body.data);
        await swrMutate('/api/about', body.data, { revalidate: false });
      } else {
        await queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.about });
        await swrMutate('/api/about');
      }

      return body.data;
    },
    [csrfToken, queryClient]
  );

  const handleFileDrop = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    // Validate
    const error = await validateWallpaperFiles(fileArray, uploadProfile);
    if (error) {
      alert(error); // Alternatively use toast
      return;
    }

    // Process all files in background dengan profile yang dipilih.
    for (const file of fileArray) {
      enqueueWallpaperUpload(file, { profile: uploadProfile });
    }

    // Clear input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    const wallpaperToDelete = wallpapers.find((w) => w.id === id);

    const storagePath = wallpaperToDelete ? extractStoragePath(wallpaperToDelete.url) : null;
    if (wallpaperToDelete && storagePath) {
      const confirmDelete = await confirm({
        title: 'Hapus wallpaper ini?',
        message:
          'File akan dihapus permanen dari Storage (termasuk poster ' +
          'dan preview untuk video). Aksi ini tidak bisa di-undo.',
        confirmText: 'Hapus',
        cancelText: 'Batal',
        tone: 'danger',
      });

      if (!confirmDelete) {
        return; // User cancelled
      }
    }

    const previousWallpapers = wallpapers;
    const previousActive = activeId;
    const newCollection = wallpapers.filter((w) => w.id !== id);
    setWallpapers(newCollection);
    // If the active wallpaper was deleted, fall back to the first remaining
    // entry, or empty string when the list becomes empty (the public site
    // resolves that to its own bundled DEFAULT_WALLPAPER_URL).
    let newActive = activeId;
    if (activeId === id) {
      newActive = newCollection[0]?.id || '';
      setActiveId(newActive);
    }

    try {
      await persistWallpaperCollectionAction({ action: 'remove', id });
      showSuccess('Wallpaper berhasil dihapus.');
    } catch (e) {
      setWallpapers(previousWallpapers);
      setActiveId(previousActive);
      const message = e instanceof Error ? e.message : 'Unknown error';
      showError(`Gagal menghapus wallpaper: ${message}`);
      return;
    }

    if (wallpaperToDelete && storagePath) {
      // Build the list of side-car files we generated for this asset.
      // For video wallpapers the upload pipeline writes a `-preview.mp4`
      // and a poster (`.jpg` from server ffmpeg, atau `.webp` setelah
      // server sharp transcode di flow direct-to-R2). Untuk safety
      // tracking dua extension supaya residual lama (sebelum sharp
      // transcode) maupun upload baru sama-sama ke-cleanup.
      const candidatePaths = new Set<string>();
      candidatePaths.add(storagePath);
      if (isVideoLink(wallpaperToDelete.url)) {
        const base = storagePath.replace(/\.(mp4|webm|mov)$/i, '');
        candidatePaths.add(`${base}-preview.mp4`);
        candidatePaths.add(`${base}.jpg`);
        candidatePaths.add(`${base}.webp`);
      }
      const posterPath = wallpaperToDelete.posterUrl
        ? extractStoragePath(wallpaperToDelete.posterUrl)
        : null;
      if (posterPath) candidatePaths.add(posterPath);

      try {
        const token = getWritableCsrfToken(csrfToken);
        await Promise.all(
          Array.from(candidatePaths).map((path) =>
            fetch(`/api/admin/upload?path=${encodeURIComponent(path)}`, {
              method: 'DELETE',
              credentials: 'include',
              headers: { 'x-csrf-token': token },
            }).catch(() => null)
          )
        );
      } catch (e) {
        console.error('Failed to delete physical wallpaper file', e);
        showError('Wallpaper terhapus dari daftar, tapi file storage gagal dibersihkan otomatis.');
      }
    }
  };

  const handleSetActive = async (id: string) => {
    // Don't apply a wallpaper accidentally while the user is editing its
    // name; the click target is the same card.
    if (renamingId === id) return;
    if (id === activeId) return;

    const previousActive = activeId;
    setActiveId(id);
    try {
      await persistWallpaperCollectionAction({ action: 'setActive', id });
      showSuccess('Wallpaper utama diperbarui.');
    } catch (e) {
      setActiveId(previousActive);
      const message = e instanceof Error ? e.message : 'Unknown error';
      showError(`Gagal menerapkan wallpaper: ${message}`);
    }
  };

  const startRename = (wp: Wallpaper) => {
    setRenamingId(wp.id);
    setRenameDraft(wp.name || '');
    setStartTimeDraft(wp.startTime !== undefined ? wp.startTime.toString() : '');
  };

  const cancelRename = () => {
    setRenamingId(null);
    setRenameDraft('');
    setStartTimeDraft('');
  };

  const commitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    const fallback = 'Custom Wallpaper';
    const nextName = trimmed.length > 0 ? trimmed.slice(0, 200) : fallback;

    const current = wallpapers.find((w) => w.id === id);
    if (!current) {
      cancelRename();
      return;
    }

    // Parse and validate start time for video wallpapers
    let parsedStartTime: number | undefined = undefined;
    const isVideo = isVideoLink(current.url);
    if (isVideo && startTimeDraft.trim() !== '') {
      const val = parseInt(startTimeDraft.trim(), 10);
      if (isNaN(val) || val < 0 || val > 250) {
        showError('Start time must be a number between 0 and 250 seconds.');
        return;
      }
      parsedStartTime = val;
    }

    // Skip the round-trip if name and startTime didn't actually change.
    if (current.name === nextName && current.startTime === parsedStartTime) {
      cancelRename();
      return;
    }

    const newCollection = wallpapers.map((w) =>
      w.id === id ? { ...w, name: nextName, startTime: parsedStartTime } : w
    );
    setWallpapers(newCollection);
    cancelRename();

    onUpdate({
      activeWallpaperId: activeId,
      collection: newCollection,
      blur: data?.blur,
    });
  };

  const handleBlurCommit = (value: number) => {
    onUpdate({
      ...data!,
      collection: wallpapers,
      activeWallpaperId: activeId,
      blur: value,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 text-lg font-medium text-gray-900">Desktop Wallpaper</h3>
        <p className="mb-6 text-sm text-gray-600">
          Pilih wallpaper utama sistem. Klik untuk menerapkan (Auto-Save).
        </p>

        {isLoading ? (
          // Loading state: tampilkan skeleton card supaya user tidak
          // melihat slot "Upload New" sendirian (yang terlihat seperti
          // koleksi kosong) sebelum data dari D1 selesai dimuat.
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={`skeleton-${i}`}
                className="aspect-video animate-pulse rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 ring-1 ring-gray-200"
              />
            ))}
          </div>
        ) : (
          <>
            <WallpaperEncodeSettings
              blurValue={blurValue}
              onBlurChange={setBlurValue}
              onBlurCommit={handleBlurCommit}
              uploadProfile={uploadProfile}
              onProfileChange={handleProfileChange}
              hasActiveUploads={hasActiveUploads}
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {wallpapers.map((wp, index) => (
                <WallpaperCard
                  key={wp.id}
                  wp={wp}
                  isActive={activeId === wp.id}
                  isHovered={hoveredId === wp.id}
                  isRenaming={renamingId === wp.id}
                  renameDraft={renameDraft}
                  startTimeDraft={startTimeDraft}
                  renameInputRef={renameInputRef}
                  // Pertama tampil di viewport: prioritize. Sisanya
                  // lazy load oleh next/image otomatis.
                  priority={index === 0}
                  onSelect={() => handleSetActive(wp.id)}
                  onMouseEnter={() => setHoveredId(wp.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === wp.id ? null : prev))}
                  onStartRename={() => startRename(wp)}
                  onRenameDraftChange={setRenameDraft}
                  onStartTimeDraftChange={setStartTimeDraft}
                  onCommitRename={() => commitRename(wp.id)}
                  onCancelRename={cancelRename}
                  onDelete={() => handleDelete(wp.id)}
                />
              ))}

              <WallpaperUploadZone
                fileInputRef={fileInputRef}
                hasActiveUploads={hasActiveUploads}
                uploadProfile={uploadProfile}
                onFiles={handleFileDrop}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Helper kept exported in case other admin components later need the same
// CDN-resize trick (mis. Notifications avatars).
export { buildOptimizedUrl, PREVIEW_WIDTH, PREVIEW_HEIGHT };
