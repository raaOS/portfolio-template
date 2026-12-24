// ═══════════════════════════════════════════════════════════════════
// SECTION MAP (WallpaperManager.tsx — 799 lines)
// L1-60:    Imports, types, constants (compression profiles, dimensions)
// L61-95:   readStoredProfile + buildOptimizedUrl helpers
// L96-284:  WallpaperManager component — state, FFmpeg init, profile selector
// L285-503: handleFileDrop — video compression + R2 upload + poster extraction
// L504-569: handleSetActive, handleDelete — wallpaper CRUD
// L570-799: JSX render — upload zone, grid, aspect ratio controls, preview
// ═══════════════════════════════════════════════════════════════════
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { WallpaperConfig, Wallpaper } from '@/types/about';
import type { AboutData } from '@/types/about';
import { useBackgroundUpload } from '@/contexts/BackgroundUploadContext';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useQueryClient } from '@tanstack/react-query';
import { ADMIN_QUERY_KEYS } from '@/app/workspace/lib/adminQueries';
import { mutate as swrMutate } from 'swr';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { extractStoragePath, isVideoLink, detectImageDimensions } from '@/lib/media';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import { readVideoDimensions, checkMinResolution } from '@/lib/videoMeta';
import { useToast } from '@/contexts/ToastContext';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import { formatSaveError } from '@/lib/admin/saveFeedback';
import WallpaperCard from './WallpaperCard';

interface WallpaperManagerProps {
  data?: WallpaperConfig;
  onUpdate: (data: WallpaperConfig) => Promise<SaveResult | boolean | void> | void;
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
  | { action: 'setActive'; id: string }
  | { action: 'updateMeta'; id: string; name?: string; blur?: number; startTime?: number };

interface WallpaperCollectionResponse {
  success?: boolean;
  data?: AboutData;
  error?: string;
  details?: string;
}

// Width target untuk preview card di admin grid (2 kolom @ aspect-video di
// container ~1200px). Pakai 800px sebagai upper bound supaya 2x DPI tetap
// tajam tanpa harus download asset 2K.
const PREVIEW_WIDTH = 800;
const PREVIEW_HEIGHT = 450;

// Hard ceiling untuk file wallpaper. Match dengan
// `MAX_CLIENT_COMPRESS_SIZE` di BackgroundUploadContext supaya validation
// admin-side dan compress-side konsisten. Live wallpaper 4K dari source
// internet tipikal 30-50 MB, jadi 60 MB cukup longgar untuk pass-through
// Ultra; di sisi lain mencegah upload 100+ MB raw export yang merusak
// Lighthouse LCP visitor mobile.
const MAX_WALLPAPER_FILE_SIZE = 60 * 1024 * 1024;

/**
 * Untuk URL Unsplash kita inject query param `w` dan `q` agar CDN-nya melayani
 * versi yang lebih kecil. Ini menghemat MB per card vs. download full-res
 * (mis. `?w=2070`) yang sebelumnya selalu ditarik penuh ke kartu kecil ini.
 */
function buildOptimizedUrl(url: string): string {
  if (!url) return url;
  const isUnsplash = url.includes('images.unsplash.com') || url.includes('plus.unsplash.com');
  if (!isUnsplash) return url;

  try {
    const u = new URL(url);
    u.searchParams.set('w', String(PREVIEW_WIDTH));
    u.searchParams.set('q', '70');
    u.searchParams.set('auto', 'format');
    u.searchParams.set('fit', 'crop');
    return u.toString();
  } catch {
    return url;
  }
}

export default function WallpaperManager({
  data,
  onUpdate: _onUpdate,
  isLoading = false,
}: WallpaperManagerProps) {
  const { csrfToken } = useAdminAuth();
  const { confirm } = useConfirm();
  const { chooseCompressionPreset } = useCompressionPreset();
  const { showError } = useToast();
  const saveBar = useSaveBar({ warnOnUnload: false });
  const retryActionRef = useRef<(() => Promise<SaveResult | boolean | void>) | null>(null);
  // No more hard-coded "default"/"minimal" wallpapers. The collection starts
  // empty; the public site has its own DEFAULT_WALLPAPER_URL fallback baked
  // into the bundle (see `os/utils/zIndexLayers.ts`), so visitors always see
  // *something* even when this list is empty.
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(data?.collection || []);
  const [activeId, setActiveId] = useState<string>(
    data?.activeWallpaperId || (data?.collection?.[0]?.id ?? '')
  );
  // Kartu wallpaper mana yang popover blur-nya sedang terbuka
  const [blurOpenId, setBlurOpenId] = useState<string | null>(null);
  const blurSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { enqueueWallpaperUpload, hasActiveUploads } = useBackgroundUpload();

  useEffect(() => {
    return () => {
      if (blurSaveTimerRef.current) clearTimeout(blurSaveTimerRef.current);
    };
  }, []);

  // Track wallpaper card mana yang user hover/active untuk lazy-play video.
  // Tanpa ini semua video di-autoplay → bandwidth habis & preview gambar
  // lain ikut antri.
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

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
    if (isLoading || !csrfToken) return;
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
            'x-csrf-token': getWritableCsrfToken(csrfToken),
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
  }, [collectionFingerprint, csrfToken, isLoading, queryClient]);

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
    // Reset input segera supaya berkas yang sama bisa dipilih ulang bila dialog dibatalkan.
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (fileArray.length === 0) return;

    // Validate
    const error = await validateWallpaperFiles(fileArray);
    if (error) {
      showError(error);
      return;
    }

    // Minta pilihan kompresi lewat popup sebelum upload berjalan.
    const compressionPreset = await chooseCompressionPreset({
      files: fileArray,
      context: 'wallpaper',
      title: 'Pilih Kompresi Wallpaper',
    });
    if (!compressionPreset) return;

    for (const file of fileArray) {
      enqueueWallpaperUpload(file, { compressionPreset });
    }
  };

  /**
   * Validasi pre-upload khusus wallpaper.
   *
   * Untuk video:
   *   - Enforce resolusi minimum 1920x1080 supaya saat tampil
   *     fullscreen sebagai wallpaper desktop, browser tidak harus
   *     upsample (yang bikin frame pecah).
   *   - Enforce ceiling 60 MB. Live wallpaper > 60 MB bikin LCP
   *     visitor mobile terjun bebas dan re-encode WASM browser bisa
   *     OOM tab. Admin diminta export ulang ke target sesuai profile
   *     dulu (1440p untuk High, 2160p untuk Ultra).
   *
   * Image: tidak divalidasi di sini karena pipeline upload sudah
   * re-encode dan resize via sharp.
   */
  /**
   * Validate semua file (video & image) sebelum di-enqueue.
   *
   * Video:
   *   - Size ≤ 60 MB (ceiling pipeline)
   *   - Min 1920×1080 (FullHD baseline)
   *
   * Image:
   *   - Size ≤ 30 MB (ceiling /api/upload route)
   *   - Min 1920×1080 (sama dengan video supaya tidak pecah saat
   *     fullscreen di display HD/4K)
   *   - Server akan auto resize ke max 3840px + transcode ke WebP q82
   *     supaya bandwidth visitor tetap hemat.
   */
  const validateWallpaperFiles = useCallback(
    async (files: File[]): Promise<string | null> => {
      const targetLabel = '1440p (~10-20 MB) atau 2160p (~30-50 MB)';
      for (const file of files) {
        if (file.size <= 0) {
          return `Berkas "${file.name}" kosong (0 byte) dan tidak dapat diunggah.`;
        }
        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');

        if (!isVideo && !isImage) {
          return (
            `File "${file.name}" tipe-nya ${file.type || 'unknown'}. ` +
            `Wallpaper hanya mendukung video (mp4/webm) atau image ` +
            `(jpg/png/webp/avif/heic/heif).`
          );
        }

        if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
          return (
            `Format ${file.type} tidak didukung untuk wallpaper desktop. ` +
            `Pakai JPG/PNG/WebP/AVIF atau video MP4/WebM.`
          );
        }

        if (isVideo) {
          // 1) Size ceiling video — fail fast sebelum metadata read.
          if (file.size > MAX_WALLPAPER_FILE_SIZE) {
            return (
              `Video "${file.name}" berukuran ${(file.size / 1024 / 1024).toFixed(1)} MB, ` +
              `melewati batas ${MAX_WALLPAPER_FILE_SIZE / 1024 / 1024} MB. ` +
              `Export ulang ke ${targetLabel} dulu, lalu upload lagi.`
            );
          }

          // 2) Resolusi minimum video.
          try {
            const dim = await readVideoDimensions(file);
            const check = checkMinResolution(dim, 1920, 1080);
            if (!check.ok) {
              return (
                `Video "${file.name}" beresolusi ${check.width}x${check.height}. ` +
                `Wallpaper video minimal 1920x1080 supaya tampilan tidak pecah ` +
                `saat di-fullscreen. Silakan upload versi resolusi lebih tinggi.`
              );
            }
          } catch (err) {
            console.error('validateWallpaperFiles: gagal baca metadata video', err);
            return (
              `Tidak bisa membaca metadata video "${file.name}". ` +
              `Pastikan file tidak rusak dan formatnya MP4/WebM.`
            );
          }
        }

        if (isImage) {
          // 1) Size ceiling image — match server `/api/upload` MAX_IMAGE_BYTES.
          const MAX_IMAGE_SIZE = 30 * 1024 * 1024;
          if (file.size > MAX_IMAGE_SIZE) {
            return (
              `Image "${file.name}" berukuran ${(file.size / 1024 / 1024).toFixed(1)} MB, ` +
              `melewati batas ${MAX_IMAGE_SIZE / 1024 / 1024} MB. ` +
              `Compress dulu (JPEG quality 85% biasanya cukup) lalu upload lagi.`
            );
          }

          // 2) Resolusi minimum image + verifikasi browser dapat men-decode format (termasuk HEIC/HEIF).
          // Sejak runtime Cloudflare Workers tidak menjalankan Sharp di server, HEIC/HEIF wajib
          // dapat di-decode oleh browser saat ini agar dikonversi ke WebP sebelum disimpan ke R2.
          const isHeic = file.type === 'image/heic' || file.type === 'image/heif';
          const objectUrl = URL.createObjectURL(file);
          try {
            const dim = await detectImageDimensions(objectUrl);
            const check = checkMinResolution(dim, 1920, 1080);
            if (!check.ok) {
              return (
                `Image "${file.name}" beresolusi ${check.width}x${check.height}. ` +
                `Wallpaper image minimal 1920x1080 supaya tampilan tidak pecah ` +
                `saat di-fullscreen. Silakan upload versi resolusi lebih tinggi.`
              );
            }
          } catch (err) {
            console.error('validateWallpaperFiles: gagal baca metadata image', err);
            if (isHeic) {
              return (
                `Browser ini tidak dapat memproses foto HEIC/HEIF "${file.name}" secara langsung. ` +
                `Simpan sebagai JPG, PNG, atau WebP terlebih dahulu agar wallpaper tampil di semua browser.`
              );
            }
            return (
              `Tidak bisa membaca metadata image "${file.name}". ` +
              `Pastikan file tidak rusak dan formatnya JPG/PNG/WebP/AVIF.`
            );
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        }
      }
      return null;
    },
    []
  );

  const handleDelete = async (id: string) => {
    if (blurSaveTimerRef.current) {
      clearTimeout(blurSaveTimerRef.current);
      blurSaveTimerRef.current = null;
    }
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
    if (blurOpenId === id) setBlurOpenId(null);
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

    const action = async (): Promise<SaveResult> => {
      try {
        await persistWallpaperCollectionAction({ action: 'remove', id });
        return { ok: true };
      } catch (e) {
        setWallpapers(previousWallpapers);
        setActiveId(previousActive);
        return { ok: false, error: formatSaveError(e) };
      }
    };
    retryActionRef.current = action;
    const result = await saveBar.runSave(action);
    if (!result.ok) {
      setWallpapers(previousWallpapers);
      setActiveId(previousActive);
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
    if (blurSaveTimerRef.current) {
      clearTimeout(blurSaveTimerRef.current);
      blurSaveTimerRef.current = null;
    }
    // Don't apply a wallpaper accidentally while the user is editing its
    // name or blur; the click target is the same card.
    if (renamingId === id || blurOpenId === id) return;
    if (id === activeId) return;

    const previousActive = activeId;
    setBlurOpenId(null);
    setActiveId(id);
    const action = async (): Promise<SaveResult> => {
      try {
        await persistWallpaperCollectionAction({ action: 'setActive', id });
        return { ok: true };
      } catch (e) {
        setActiveId(previousActive);
        return { ok: false, error: formatSaveError(e) };
      }
    };
    retryActionRef.current = action;
    await saveBar.runSave(action, { allowSupersede: true });
  };

  const handleToggleBlur = (id: string) => {
    if (renamingId === id) cancelRename();
    setBlurOpenId((prev) => (prev === id ? null : id));
  };

  const persistPerWallpaperBlur = (id: string, clamped: number) => {
    // Gunakan mutasi atomik updateMeta agar tidak menimpa collection & menghapus wallpaper R2 baru.
    setWallpapers((prev) => prev.map((w) => (w.id === id ? { ...w, blur: clamped } : w)));
    const action = async (): Promise<SaveResult> => {
      try {
        await persistWallpaperCollectionAction({ action: 'updateMeta', id, blur: clamped });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: formatSaveError(e) };
      }
    };
    retryActionRef.current = action;
    void saveBar.runSave(action, { allowSupersede: true });
  };

  const handleBlurPreview = (id: string, nextBlur: number) => {
    const clamped = Math.max(0, Math.min(20, Math.round(nextBlur)));
    setWallpapers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, blur: clamped } : w))
    );
    if (blurSaveTimerRef.current) clearTimeout(blurSaveTimerRef.current);
    blurSaveTimerRef.current = setTimeout(() => {
      blurSaveTimerRef.current = null;
      persistPerWallpaperBlur(id, clamped);
    }, 350);
  };

  const handleBlurCommit = (id: string, nextBlur: number) => {
    if (blurSaveTimerRef.current) {
      clearTimeout(blurSaveTimerRef.current);
      blurSaveTimerRef.current = null;
    }
    const clamped = Math.max(0, Math.min(20, Math.round(nextBlur)));
    persistPerWallpaperBlur(id, clamped);
  };

  const startRename = (wp: Wallpaper) => {
    setBlurOpenId(null);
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
    if (blurSaveTimerRef.current) {
      clearTimeout(blurSaveTimerRef.current);
      blurSaveTimerRef.current = null;
    }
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

    setWallpapers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, name: nextName, startTime: parsedStartTime } : w))
    );
    cancelRename();

    const action = async (): Promise<SaveResult> => {
      try {
        await persistWallpaperCollectionAction({
          action: 'updateMeta',
          id,
          name: nextName,
          ...(parsedStartTime !== undefined ? { startTime: parsedStartTime } : {}),
        });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: formatSaveError(e) };
      }
    };
    retryActionRef.current = action;
    void saveBar.runSave(action, { allowSupersede: true });
  };

  return (
    <div className="space-y-6">
      <div>
        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={`skeleton-${i}`}
                className="aspect-video rounded-xl border-[1.5px] border-[#0D0D10]/15 bg-[#F8F8F6]"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {wallpapers.map((wp, index) => (
              <WallpaperCard
                key={wp.id}
                wp={wp}
                isActive={activeId === wp.id}
                isHovered={hoveredId === wp.id}
                isRenaming={renamingId === wp.id}
                isBlurOpen={blurOpenId === wp.id}
                effectiveBlur={wp.blur ?? (activeId === wp.id ? (data?.blur ?? 0) : 0)}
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
                onToggleBlur={() => handleToggleBlur(wp.id)}
                onBlurPreview={(val) => handleBlurPreview(wp.id, val)}
                onBlurCommit={(val) => handleBlurCommit(wp.id, val)}
                onCloseBlur={() => setBlurOpenId(null)}
                onDelete={() => handleDelete(wp.id)}
              />
            ))}

              {/* Minimal Brutalism Upload Tile */}
              <div className="aspect-video w-full">
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="video/mp4,video/webm,image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
                  multiple
                  onChange={(e) => {
                    if (e.target.files) void handleFileDrop(e.target.files);
                  }}
                />
                <button
                  type="button"
                  aria-label="Unggah wallpaper dengan memilih file atau menyeretnya ke sini"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    if (e.dataTransfer.files) void handleFileDrop(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`group relative flex h-full w-full cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-[1.5px] border-dashed px-4 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                    isDragOver
                      ? 'border-[#1E45FB] bg-[#1E45FB]/[0.06]'
                      : hasActiveUploads
                        ? 'border-[#0D0D10] bg-[#F8F8F6]'
                        : 'border-[#0D0D10] bg-[#F8F8F6] hover:bg-white'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] transition-colors ${
                      hasActiveUploads
                        ? 'bg-[#CDF22B] text-[#0D0D10]'
                        : isDragOver
                          ? 'bg-[#1E45FB] text-white'
                          : 'bg-white text-[#0D0D10] group-hover:bg-[#1E45FB] group-hover:text-white'
                    }`}
                  >
                    {hasActiveUploads ? (
                      <Loader2 size={24} className="animate-spin motion-reduce:animate-none" />
                    ) : (
                      <Plus size={24} />
                    )}
                  </span>
                  <span className="pointer-events-none block">
                    <span className="block text-sm font-bold text-[#0D0D10]">
                      {hasActiveUploads
                        ? 'Mengunggah di latar belakang…'
                        : isDragOver
                          ? 'Lepas berkas di sini'
                          : 'Unggah Wallpaper'}
                    </span>
                    <span className="mt-1 block text-xs text-[#64646E]">
                      {hasActiveUploads
                        ? 'Aman pindah menu · Klik lagi untuk menambah antrean'
                        : `Gambar atau Video · Min. 1920×1080 · Maks. ${MAX_WALLPAPER_FILE_SIZE / 1024 / 1024} MB`}
                    </span>
                  </span>
                </button>
              </div>
          </div>
        )}
      </div>

      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        savingLabel="Menyimpan pengaturan wallpaper…"
        savedLabel="Wallpaper tersimpan"
        onSave={() => {
          if (retryActionRef.current) void saveBar.runSave(retryActionRef.current);
        }}
        onDismissError={saveBar.dismissToIdle}
      />
    </div>
  );
}

// Helper kept exported in case other admin components later need the same
// CDN-resize trick (mis. Notifications avatars).
export { buildOptimizedUrl, PREVIEW_WIDTH, PREVIEW_HEIGHT };
