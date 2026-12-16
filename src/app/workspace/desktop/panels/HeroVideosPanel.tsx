'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard, Trash2, Upload } from 'lucide-react';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useFFmpeg } from '@/app/workspace/components/file-upload/hooks/useFFmpeg';
import { useConfirm } from '@/components/admin/ConfirmDialog';

/**
 * Panel Video Hero (v1.3.49, auto-poster v1.3.57) — CRUD rekaman demo
 * untuk lembaran koridor hero halaman jualan storefront.
 *
 * Alur upload per slot: rekaman mentah (HP/laptop, format apa pun) →
 * dikompres OTOMATIS di browser (WASM FFmpeg, profil `standard`:
 * MP4 H.264 720p, audio dibuang, faststart) → **auto-poster**: 1 frame
 * (±detik ke-1) diekstrak dari video terkompres menjadi foto JPEG →
 * keduanya diunggah ke R2 lewat `/api/admin/upload?folder=hero-videos` →
 * URL video + poster disimpan di D1 lewat `/api/admin/hero-videos`.
 * Poster = gambar dasar lembaran ber-video (selagi video buffer /
 * reduced-motion pengunjung melihat frame videonya sendiri) dan IKUT
 * BERGANTI otomatis tiap ganti rekaman. Gagal ekstrak poster = upload
 * video tetap lanjut tanpa poster. Slot kosong = gambar screenshot statis.
 *
 * Owner-only: route API dibalas 404 di deployment klien (requireOwnerMode)
 * dan app ini tidak tampil di desktop admin klien (ownerOnly di registry).
 *
 * Serialize: WASM FFmpeg single-thread — satu encode pada satu waktu,
 * tombol lain dinonaktifkan saat ada yang sibuk.
 */

const SLOT_LABELS: Record<string, string> = {
  'os-desktop': 'OS Desktop',
  'infinite-canvas': 'Infinite Canvas',
  'spatial-gallery': 'Spatial Gallery',
  leafthrough: 'LeafThrough',
};
const SLOTS = Object.keys(SLOT_LABELS);
/** Rekaman mentah > 500 MB tidak layak diproses di browser. */
const MAX_RAW_BYTES = 500 * 1024 * 1024;

type SlotState = {
  busy: boolean;
  progress: number;
  error: string;
};

const IDLE_SLOT: SlotState = { busy: false, progress: 0, error: '' };

/**
 * Auto-poster (v1.3.57): ekstrak 1 frame (±detik ke-1) dari video hasil
 * kompres → JPEG via canvas. Gagal/timeout (12 dtk) → `null` — upload
 * video tetap lanjut tanpa poster.
 */
function extractPosterFrame(videoBlob: Blob): Promise<Blob | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(videoBlob);
    const el = document.createElement('video');
    let settled = false;
    const finish = (result: Blob | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      el.removeAttribute('src');
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 12000);
    el.muted = true;
    el.playsInline = true;
    el.preload = 'auto';
    el.addEventListener('error', () => finish(null));
    el.addEventListener('loadeddata', () => {
      const target =
        Number.isFinite(el.duration) && el.duration > 0
          ? Math.min(1, el.duration / 2)
          : 0;
      try {
        el.currentTime = target;
      } catch {
        finish(null);
      }
    });
    el.addEventListener('seeked', () => {
      try {
        const width = el.videoWidth || 1280;
        const height = el.videoHeight || 720;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(null);
        ctx.drawImage(el, 0, 0, width, height);
        canvas.toBlob(
          (blob) => finish(blob && blob.size > 0 ? blob : null),
          'image/jpeg',
          0.82
        );
      } catch {
        finish(null);
      }
    });
    el.src = objectUrl;
  });
}

export default function HeroVideosPanel() {
  const { confirm } = useConfirm();
  const [videos, setVideos] = useState<Record<string, string>>({});
  const [posters, setPosters] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [slots, setSlots] = useState<Record<string, SlotState>>({});
  const [ffmpegStatus, setFfmpegStatus] = useState('');
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Satu encode pada satu waktu (WASM FFmpeg single-thread).
  const anyBusy = Object.values(slots).some((s) => s.busy);

  const { compressVideo } = useFFmpeg(
    useCallback((status: string) => setFfmpegStatus(status), [])
  );

  const setSlot = useCallback(
    (slot: string, patch: Partial<SlotState>) => {
      setSlots((prev) => ({
        ...prev,
        [slot]: { ...(prev[slot] || IDLE_SLOT), ...patch },
      }));
    },
    []
  );

  const fetchVideos = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/hero-videos');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.videos !== 'object' || !data.videos) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setVideos(data.videos as Record<string, string>);
      setPosters((data.posters as Record<string, string>) || {});
    } catch (err) {
      console.error('[HeroVideosPanel] Gagal memuat video hero:', err);
      setLoadError('Gagal memuat video hero. Coba segarkan halaman.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load awal ditunda ke macrotask berikutnya (rule react-hooks/set-state-in-effect).
  useEffect(() => {
    const timer = setTimeout(() => void fetchVideos(), 0);
    return () => clearTimeout(timer);
  }, [fetchVideos]);

  const saveUrl = useCallback(
    async (slot: string, url: string, posterUrl: string) => {
      const res = await fetch('/api/admin/hero-videos', {
        method: 'PUT',
        headers: { 'x-csrf-token': getWritableCsrfToken(null) },
        credentials: 'include',
        body: JSON.stringify({ slug: slot, url, posterUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setVideos(data.videos as Record<string, string>);
      setPosters((data.posters as Record<string, string>) || {});
    },
    []
  );

  const handleFile = useCallback(
    async (slot: string, file: File) => {
      if (!file.type.startsWith('video/')) {
        setSlot(slot, { error: 'File harus video (mp4/webm/mov).' });
        return;
      }
      if (file.size > MAX_RAW_BYTES) {
        setSlot(slot, {
          error: 'Rekaman mentah terlalu besar (>500 MB) — potong durasinya.',
        });
        return;
      }

      setSlot(slot, { busy: true, progress: 0, error: '' });
      setNotice('');
      try {
        // 1. Kompres di browser → MP4 H.264 720p, audio dibuang, faststart
        //    (mulai diputar sambil masih diunduh — buka browser cold pun
        //    video hero langsung hidup).
        const compressed = await compressVideo(file, (p) =>
          setSlot(slot, { progress: p })
        );
        const named = new File([await compressed.arrayBuffer()], `hero-${slot}.mp4`, {
          type: 'video/mp4',
        });

        // 2. Auto-poster (v1.3.57): ekstrak 1 frame dari video terkompres
        //    → foto dasar lembaran ikut terunggah & berganti otomatis.
        setSlot(slot, { progress: 100 });
        const posterBlob = await extractPosterFrame(named);

        // 3. Unggah video ke R2 (folder hero-videos; route upload
        //    menghormati folder yang diawali `assets/`).
        const formData = new FormData();
        formData.append('file', named);
        const res = await fetch(
          `/api/admin/upload?folder=assets/hero-videos&filename=hero-${slot}`,
          {
            method: 'POST',
            headers: { 'x-csrf-token': getWritableCsrfToken(null) },
            credentials: 'include',
            body: formData,
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) {
          throw new Error(data.error || `Upload gagal (HTTP ${res.status})`);
        }

        // 4. Unggah poster (gagal = tanpa poster, bukan gagal total —
        //    rekaman tetap tersimpan).
        let posterUrl = '';
        if (posterBlob) {
          try {
            const posterForm = new FormData();
            posterForm.append(
              'file',
              new File([posterBlob], `hero-${slot}-poster.jpg`, {
                type: 'image/jpeg',
              })
            );
            const pres = await fetch(
              `/api/admin/upload?folder=assets/hero-videos&filename=hero-${slot}-poster`,
              {
                method: 'POST',
                headers: { 'x-csrf-token': getWritableCsrfToken(null) },
                credentials: 'include',
                body: posterForm,
              }
            );
            const pdata = await pres.json().catch(() => ({}));
            if (pres.ok && pdata.url) {
              posterUrl = new URL(String(pdata.url), window.location.origin).toString();
            }
          } catch (posterErr) {
            console.warn('[HeroVideosPanel] Poster gagal diunggah:', posterErr);
          }
        }

        // 5. Simpan URL video + poster ke D1 → hero ter-update dalam ±1 menit
        //    (ISR 60 dtk). Route upload mengembalikan URL relatif (/r2/…)
        //    sedangkan validasi service mewajibkan http(s) absolut.
        const absoluteUrl = new URL(String(data.url), window.location.origin).toString();
        await saveUrl(slot, absoluteUrl, posterUrl);
        setNotice(
          `Video ${SLOT_LABELS[slot]} tersimpan${
            posterUrl ? ' + poster otomatis' : ''
          }. Hero ter-update otomatis dalam ±1 menit.`
        );
      } catch (err) {
        console.error(`[HeroVideosPanel] Gagal upload ${slot}:`, err);
        setSlot(slot, {
          error:
            err instanceof Error ? err.message : 'Gagal memproses rekaman.',
        });
      } finally {
        setSlot(slot, { busy: false });
        setFfmpegStatus('');
      }
    },
    [compressVideo, saveUrl, setSlot]
  );

  const handleDelete = useCallback(
    async (slot: string) => {
      const ok = await confirm({
        title: `Hapus video hero ${SLOT_LABELS[slot]}?`,
        message: 'Hero akan kembali memakai gambar screenshot statis.',
        confirmText: 'Hapus',
        cancelText: 'Batal',
        tone: 'danger',
      });
      if (!ok) return;
      setSlot(slot, { busy: true, error: '' });
      setNotice('');
      try {
        await saveUrl(slot, '', '');
        setNotice(`Video ${SLOT_LABELS[slot]} dihapus — hero kembali memakai gambar screenshot.`);
      } catch (err) {
        setSlot(slot, {
          error: err instanceof Error ? err.message : 'Gagal menghapus video.',
        });
      } finally {
        setSlot(slot, { busy: false });
      }
    },
    [confirm, saveUrl, setSlot]
  );

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
        <p className="mb-1 font-medium text-neutral-800">
          Rekaman demo untuk lembaran hero halaman jualan
        </p>
        <p>
          Rekam layar demo (durasi pendek ±15–30 detik, tanpa suara) lalu
          upload di slot template yang sesuai. Rekaman dikompres otomatis di
          browser (MP4, 720p, audio dibuang) sebelum disimpan — file mentah
          besar pun aman. Sekaligus, satu foto frame dari rekaman otomatis
          dijadikan poster (gambar dasar lembaran selagi video dimuat, ikut
          berganti tiap ganti rekaman). Slot kosong otomatis memakai gambar
          screenshot.
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
          {notice}
        </div>
      )}
      {loadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-neutral-500">Memuat video hero…</p>
      ) : (
        SLOTS.map((slot) => {
          const state = slots[slot] || IDLE_SLOT;
          const url = videos[slot];
          return (
            <section
              key={slot}
              className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 md:flex-row md:items-start"
            >
              <div className="flex-1">
                <div className="mb-2 flex items-center gap-2">
                  <Clapperboard className="h-4 w-4 text-rose-500" aria-hidden />
                  <h3 className="text-sm font-semibold text-neutral-800">
                    {SLOT_LABELS[slot]}
                  </h3>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500">
                    {url ? 'aktif' : 'default'}
                  </span>
                </div>

                {url ? (
                  <video
                    key={url}
                    src={url}
                    muted
                    loop
                    playsInline
                    controls
                    preload="metadata"
                    className="mb-2 w-full max-w-sm rounded-lg border border-neutral-200 bg-black"
                  />
                ) : (
                  <p className="mb-2 text-xs text-neutral-500">
                    Belum ada rekaman — hero memakai gambar screenshot.
                  </p>
                )}

                {posters[slot] && (
                  <div className="mb-2 flex items-center gap-2">
                    <img
                      src={posters[slot]}
                      alt={`Poster otomatis ${SLOT_LABELS[slot]}`}
                      className="h-14 w-28 rounded border border-neutral-200 object-cover"
                    />
                    <p className="text-xs text-neutral-500">
                      Poster otomatis — tampil selagi video dimuat, ikut
                      berganti tiap ganti rekaman.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={(el) => {
                      inputRefs.current[slot] = el;
                    }}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleFile(slot, file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={state.busy || anyBusy}
                    onClick={() => inputRefs.current[slot]?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden />
                    {url ? 'Ganti rekaman' : 'Upload rekaman'}
                  </button>
                  {url && (
                    <button
                      type="button"
                      disabled={state.busy || anyBusy}
                      onClick={() => void handleDelete(slot)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <div className="w-full md:w-56">
                {state.busy && (
                  <div className="space-y-1">
                    <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
                      <div
                        className="h-full rounded-full bg-zinc-900 transition-[width] duration-200 motion-reduce:transition-none"
                        style={{ width: `${Math.max(4, state.progress)}%` }}
                      />
                    </div>
                    <p className="text-xs text-neutral-500">
                      {ffmpegStatus || 'Memproses…'}
                    </p>
                  </div>
                )}
                {state.error && (
                  <p className="text-xs text-red-600">{state.error}</p>
                )}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
