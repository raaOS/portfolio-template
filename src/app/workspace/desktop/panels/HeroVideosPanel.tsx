'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Trash2, Upload } from 'lucide-react';
import { SaveMorphButton } from '@/components/admin/SaveActionBar';
import { formatSaveError } from '@/lib/admin/saveFeedback';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import {
  DEFAULT_HERO_SPIRAL,
  DEFAULT_HERO_TUNNEL,
  HERO_SPIRAL_LIMITS,
  HERO_TUNNEL_LIMITS,
  heroSpiralEquals,
  heroTunnelEquals,
  isHeroStyle,
  normalizeHeroSpiral,
  normalizeHeroTunnel,
  type HeroSpiralSettings,
  type HeroStyle,
  type HeroTunnelSettings,
} from '@/lib/services/heroStyleService';
import { useFFmpeg } from '@/app/workspace/components/file-upload/hooks/useFFmpeg';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import { TEMPLATES_DATA } from '@/components/landing/templates';
import MagazineShowcase from '@/components/landing/MagazineShowcase';
import SpiralHero from '@/components/landing/SpiralHero';
import TunnelHero from '@/components/landing/TunnelHero';
import '@/components/landing/landing.css';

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
  'depth-scroll': 'Depth Scroll',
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

function parseLooseNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/%/g, '').replace(',', '.');
  if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function SpiralSliderField({
  label,
  value,
  min,
  max,
  step,
  format,
  parse,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  parse: (raw: string) => number | null;
  onChange: (value: number) => void;
}) {
  const shown = format(value);
  const [draft, setDraft] = useState(shown);
  const [editing, setEditing] = useState(false);
  const skipCommitRef = useRef(false);

  const commit = () => {
    setEditing(false);
    if (skipCommitRef.current) {
      skipCommitRef.current = false;
      setDraft(shown);
      return;
    }
    const parsed = parse(draft);
    if (parsed === null) {
      setDraft(shown);
      return;
    }
    onChange(parsed);
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs text-[#0D0D10]">
        <span>{label}</span>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Nilai ${label}`}
          value={editing ? draft : shown}
          onFocus={() => {
            setDraft(shown.replace(/%/g, ''));
            setEditing(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            const parsed = parse(next);
            if (parsed !== null) onChange(parsed);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
            if (e.key === 'Escape') {
              skipCommitRef.current = true;
              setDraft(shown.replace(/%/g, ''));
              setEditing(false);
              e.currentTarget.blur();
            }
          }}
          className="h-6 w-[4.5rem] min-h-0 min-w-0 rounded-md border border-zinc-300 bg-white px-1.5 text-right font-mono text-[11px] text-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#1E45FB]"
      />
    </div>
  );
}

const HERO_STYLE_OPTIONS: ReadonlyArray<{
  value: HeroStyle;
  label: string;
  description: string;
}> = [
  {
    value: 'stack',
    label: 'Tumpukan Demo',
    description:
      'Koridor majalah 3D — lembaran template berjajar meluncur di panggung hero (tampilan lama).',
  },
  {
    value: 'spiral',
    label: 'Spiral Museum Ramp',
    description:
      'Galeri dinding melengkung putih — 5 kartu template di dinding spiral, klik kartu membuka live preview.',
  },
  {
    value: 'tunnel',
    label: 'Warp Speed Picture Tunnel',
    description:
      'Lorong gambar variasi 4 — 5 tangkapan template yang sama, belok mengikuti kursor, tahan untuk terbang cepat.',
  },
];

const HERO_STYLE_LABEL: Record<HeroStyle, string> = {
  stack: 'Tumpukan Demo',
  spiral: 'Spiral Museum Ramp',
  tunnel: 'Warp Speed Picture Tunnel',
};

function readHeroStyle(value: unknown): HeroStyle {
  return isHeroStyle(value) ? value : 'stack';
}

const TUNNEL_GROUPS: Array<{
  title: string;
  fields: Array<{
    label: string;
    key: keyof HeroTunnelSettings;
    step: number;
    unit?: string;
  }>;
}> = [
  {
    title: 'tunnel',
    fields: [
      { label: 'perspective', key: 'perspective', step: 10, unit: 'px' },
      { label: 'perspective origin x', key: 'originX', step: 1, unit: '%' },
      { label: 'perspective origin y', key: 'originY', step: 1, unit: '%' },
      { label: 'curve', key: 'curve', step: 1, unit: '%' },
      { label: 'curve smooth', key: 'followLag', step: 0.05 },
      { label: 'hollow', key: 'hollow', step: 1, unit: '%' },
    ],
  },
  {
    title: 'pictures',
    fields: [
      { label: 'size', key: 'size', step: 1, unit: '%' },
      { label: 'landscapes', key: 'landscapes', step: 1, unit: '%' },
      { label: 'spread', key: 'spread', step: 1, unit: '%' },
      { label: 'spacing', key: 'spacing', step: 0.5, unit: '%' },
      { label: 'bow', key: 'bow', step: 1, unit: '%' },
      { label: 'elastic', key: 'wobble', step: 1, unit: '%' },
    ],
  },
  {
    title: 'focus',
    fields: [
      { label: 'focus', key: 'focus', step: 1, unit: '%' },
      { label: 'sharp range', key: 'range', step: 1, unit: '%' },
      { label: 'blur', key: 'blur', step: 0.5, unit: '%' },
    ],
  },
  {
    title: 'scroll',
    fields: [
      { label: 'visible depth', key: 'depth', step: 1 },
      { label: 'scroll per picture', key: 'distance', step: 5, unit: 'px' },
      { label: 'smooth', key: 'smooth', step: 0.05 },
      { label: 'speed when held', key: 'boost', step: 10, unit: '/s' },
      { label: 'pull back', key: 'windup', step: 1, unit: '/s' },
      { label: 'pull back time', key: 'windupTime', step: 0.05, unit: 's' },
      { label: 'speed-up smooth', key: 'boostLag', step: 0.05 },
      { label: 'slow-down smooth', key: 'slowLag', step: 0.05 },
      { label: 'streak', key: 'streak', step: 1, unit: 'ms' },
      { label: 'streak delay', key: 'streakDelay', step: 0.05, unit: 's' },
    ],
  },
];

function formatTunnelValue(value: number, step: number, unit?: string): string {
  const text =
    step < 1 ? value.toFixed(step < 0.1 ? 2 : 1) : String(Math.round(value));
  return unit ? `${text}${unit}` : text;
}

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
  const { chooseCompressionPreset } = useCompressionPreset();
  const [videos, setVideos] = useState<Record<string, string>>({});
  const [posters, setPosters] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [slots, setSlots] = useState<Record<string, SlotState>>({});
  const [ffmpegStatus, setFfmpegStatus] = useState('');
  const [heroStyle, setHeroStyle] = useState<HeroStyle>('stack');
  const [styleDraft, setStyleDraft] = useState<HeroStyle>('stack');
  const [spiralSaved, setSpiralSaved] = useState<HeroSpiralSettings>({
    ...DEFAULT_HERO_SPIRAL,
  });
  const [spiralDraft, setSpiralDraft] = useState<HeroSpiralSettings>({
    ...DEFAULT_HERO_SPIRAL,
  });
  const [tunnelSaved, setTunnelSaved] = useState<HeroTunnelSettings>({
    ...DEFAULT_HERO_TUNNEL,
  });
  const [tunnelDraft, setTunnelDraft] = useState<HeroTunnelSettings>({
    ...DEFAULT_HERO_TUNNEL,
  });
  const [styleLoading, setStyleLoading] = useState(true);
  const [styleSaving, setStyleSaving] = useState(false);
  const [styleSaved, setStyleSaved] = useState(false);
  const [styleError, setStyleError] = useState('');
  const [styleNotice, setStyleNotice] = useState('');
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const styleSavedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearStyleSavedTimer = useCallback(() => {
    if (styleSavedTimerRef.current) {
      clearTimeout(styleSavedTimerRef.current);
      styleSavedTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearStyleSavedTimer();
    };
  }, [clearStyleSavedTimer]);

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

  const fetchHeroStyle = useCallback(async () => {
    setStyleLoading(true);
    setStyleError('');
    try {
      const res = await fetch('/api/admin/hero-style', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      const next = readHeroStyle(data.style);
      const nextSpiral = normalizeHeroSpiral(data.spiral);
      const nextTunnel = normalizeHeroTunnel(data.tunnel);
      setHeroStyle(next);
      setStyleDraft(next);
      setSpiralSaved(nextSpiral);
      setSpiralDraft(nextSpiral);
      setTunnelSaved(nextTunnel);
      setTunnelDraft(nextTunnel);
    } catch (err) {
      console.error('[HeroVideosPanel] Gagal memuat gaya hero:', err);
      setStyleError('Gagal memuat gaya hero. Coba segarkan halaman.');
    } finally {
      setStyleLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void fetchHeroStyle(), 0);
    return () => clearTimeout(timer);
  }, [fetchHeroStyle]);

  const saveHeroStyle = useCallback(async () => {
    clearStyleSavedTimer();
    setStyleSaving(true);
    setStyleSaved(false);
    setStyleError('');
    setStyleNotice('');
    try {
      const res = await fetch('/api/admin/hero-style', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(null),
        },
        credentials: 'include',
        body: JSON.stringify({
          style: styleDraft,
          spiral: spiralDraft,
          tunnel: tunnelDraft,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        style?: string;
        spiral?: unknown;
        tunnel?: unknown;
        error?: string;
      };
      if (!res.ok || !data.success) {
        setStyleError(formatSaveError(null, res.status, data.error));
        return;
      }
      const next = readHeroStyle(data.style);
      const nextSpiral = normalizeHeroSpiral(data.spiral);
      const nextTunnel = normalizeHeroTunnel(data.tunnel);
      setHeroStyle(next);
      setStyleDraft(next);
      setSpiralSaved(nextSpiral);
      setSpiralDraft(nextSpiral);
      setTunnelSaved(nextTunnel);
      setTunnelDraft(nextTunnel);
      setStyleSaved(true);
      setStyleNotice(
        `Hero disimpan: ${HERO_STYLE_LABEL[next]}. Homepage storefront memakai tampilan baru.`
      );
      styleSavedTimerRef.current = setTimeout(() => {
        styleSavedTimerRef.current = null;
        setStyleSaved(false);
      }, 2400);
    } catch (err) {
      console.error('[HeroVideosPanel] Gagal menyimpan gaya hero:', err);
      setStyleError(formatSaveError(err));
    } finally {
      setStyleSaving(false);
    }
  }, [clearStyleSavedTimer, spiralDraft, styleDraft, tunnelDraft]);

  const previewImages = useMemo(
    () =>
      TEMPLATES_DATA.map((tpl) => ({
        src: posters[tpl.id] || tpl.screenshot,
        alt: tpl.name,
        previewUrl: tpl.previewUrl,
        previewVideo: videos[tpl.id],
        orderable: tpl.orderable,
        subtitle: tpl.subtitle,
        description: tpl.description,
        features: tpl.features,
      })),
    [posters, videos]
  );

  const appearanceDirty =
    styleDraft !== heroStyle ||
    !heroSpiralEquals(spiralDraft, spiralSaved) ||
    !heroTunnelEquals(tunnelDraft, tunnelSaved);

  const patchSpiral = (patch: Partial<HeroSpiralSettings>) => {
    clearStyleSavedTimer();
    setSpiralDraft((prev) => normalizeHeroSpiral({ ...prev, ...patch }));
    setStyleNotice('');
    setStyleError('');
    setStyleSaved(false);
  };

  const patchTunnel = (patch: Partial<HeroTunnelSettings>) => {
    clearStyleSavedTimer();
    setTunnelDraft((prev) => normalizeHeroTunnel({ ...prev, ...patch }));
    setStyleNotice('');
    setStyleError('');
    setStyleSaved(false);
  };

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
      if (file.size <= 0) {
        setSlot(slot, { error: 'Berkas kosong (0 byte) tidak dapat diunggah.' });
        return;
      }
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

      const preset = await chooseCompressionPreset({
        files: [file],
        context: 'default',
        title: `Pilih Kompresi Video Hero (${SLOT_LABELS[slot] || slot})`,
      });
      if (!preset) return;

      const MAX_FORMDATA_VIDEO_BYTES = 60 * 1024 * 1024;
      if (preset === 'original' && file.size > MAX_FORMDATA_VIDEO_BYTES) {
        setSlot(slot, {
          error:
            'Video > 60 MB tidak bisa diunggah tanpa kompresi. Pilih preset Ringan, Seimbang, atau Tajam.',
        });
        return;
      }

      setSlot(slot, { busy: true, progress: 0, error: '' });
      setNotice('');
      try {
        // 1. Kompres di browser sesuai preset yang dipilih (atau unggah asli bila dipilih Asli).
        const processed =
          preset === 'original'
            ? file
            : await compressVideo(
                file,
                (p) => setSlot(slot, { progress: p }),
                { compressionPreset: preset, context: 'default', keepOriginalIfLarger: false }
              );
        if (processed.size > MAX_FORMDATA_VIDEO_BYTES) {
          throw new Error(
            'Hasil kompresi video masih melewati batas 60 MB. Pilih preset lebih ringan atau potong durasinya.'
          );
        }
        const named = new File(
          [processed],
          `hero-${slot}.${processed.type === 'video/webm' ? 'webm' : 'mp4'}`,
          {
            type: processed.type || 'video/mp4',
          }
        );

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
    [chooseCompressionPreset, compressVideo, saveUrl, setSlot]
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
    <div className="ws-modal-root mx-auto flex max-w-6xl flex-1 flex-col gap-5 overflow-y-auto p-4 md:p-6">
      <header className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-[#0D0D10]">Video Hero</h2>
        <p className="text-xs text-[#64646E]">
          Atur gaya hero homepage langsung di pratinjau. Perubahan slider terlihat
          sebelum disimpan. Pengunjung baru melihat hasil setelah Simpan.
        </p>
      </header>

      {styleLoading ? (
        <p role="status" className="text-sm text-[#64646E]">
          Memuat gaya hero…
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E6E6EC] py-3">
            <fieldset disabled={styleSaving} className="min-w-0 border-0 p-0">
              <legend className="sr-only">Gaya hero homepage</legend>
              <div className="flex flex-wrap items-center gap-4">
                {HERO_STYLE_OPTIONS.map((option) => {
                  const active = styleDraft === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 text-xs font-semibold ${
                        active ? 'text-[#1E45FB]' : 'text-[#64646E] hover:text-[#0D0D10]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="hero-style"
                        value={option.value}
                        checked={active}
                        onChange={() => {
                          clearStyleSavedTimer();
                          setStyleDraft(option.value);
                          setStyleNotice('');
                          setStyleError('');
                          setStyleSaved(false);
                        }}
                        className="sr-only"
                      />
                      {option.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearStyleSavedTimer();
                  if (styleDraft === 'tunnel') {
                    setTunnelDraft({ ...DEFAULT_HERO_TUNNEL });
                  } else {
                    setSpiralDraft({ ...DEFAULT_HERO_SPIRAL });
                  }
                  setStyleNotice('');
                  setStyleError('');
                  setStyleSaved(false);
                }}
                disabled={styleSaving}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] hover:text-[#1E45FB] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Kembalikan nilai sekarang
              </button>
              <SaveMorphButton
                phase={
                  styleSaving
                    ? 'saving'
                    : styleError
                      ? 'error'
                      : styleSaved
                        ? 'saved'
                        : 'idle'
                }
                idleLabel="Simpan gaya hero"
                savingLabel="Menyimpan…"
                savedLabel="Tersimpan"
                disabled={styleLoading || (!appearanceDirty && !styleError && !styleSaved && !styleSaving)}
                onClick={() => void saveHeroStyle()}
              />
            </div>
          </div>

          {styleNotice && (
            <p role="status" className="text-xs text-emerald-700">
              {styleNotice}
            </p>
          )}
          {styleError && (
            <p role="alert" className="text-xs text-red-600">
              {styleError}
            </p>
          )}

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,0.8fr)]">
            <section aria-labelledby="hero-preview-heading" className="min-w-0">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h3
                  id="hero-preview-heading"
                  className="text-sm font-semibold text-[#0D0D10]"
                >
                  Pratinjau langsung
                </h3>
                <p className="text-[11px] text-[#64646E]">
                  {styleDraft === 'spiral'
                    ? 'Gerakkan kursor atau gulir di panggung'
                    : styleDraft === 'tunnel'
                      ? 'Kursor membelokkan lorong. Tahan untuk terbang cepat.'
                      : 'Tumpukan memakai rekaman di bawah'}
                </p>
              </div>
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0D10]">
                {styleDraft === 'spiral' ? (
                  <SpiralHero
                    images={previewImages}
                    settings={spiralDraft}
                    preview
                  />
                ) : styleDraft === 'tunnel' ? (
                  <TunnelHero
                    images={previewImages}
                    preview
                    settings={tunnelDraft}
                  />
                ) : (
                  <MagazineShowcase images={previewImages} />
                )}
              </div>
            </section>

            <section aria-labelledby="hero-spiral-heading" className="min-w-0 space-y-4">
              <h3
                id="hero-spiral-heading"
                className="text-sm font-semibold text-[#0D0D10]"
              >
                {styleDraft === 'tunnel'
                  ? 'Setting Warp Speed'
                  : 'Setting lorong dinding'}
              </h3>
              {styleDraft === 'stack' ? (
                <p className="text-xs leading-relaxed text-[#64646E]">
                  Setting lorong aktif saat gaya Spiral Museum Ramp dipilih.
                  Setting tunnel aktif saat Warp Speed Picture Tunnel dipilih.
                  Rekaman di bawah hanya dipakai tumpukan demo.
                </p>
              ) : styleDraft === 'tunnel' ? (
                <div className="space-y-4">
                  <p className="text-[11px] leading-relaxed text-[#64646E]">
                    Nama slider sama dengan panel demo. Blur meredupkan gambar
                    di luar fokus. Streak menarik gambar jadi garis ke titik
                    lenyap, seperti variasi 4.
                  </p>
                  {TUNNEL_GROUPS.map((group) => (
                    <div key={group.title} className="space-y-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64646E]">
                        {group.title}
                      </p>
                      {group.fields.map((field) => {
                        const limit = HERO_TUNNEL_LIMITS[field.key];
                        return (
                          <SpiralSliderField
                            key={field.key}
                            label={field.label}
                            value={tunnelDraft[field.key]}
                            min={limit.min}
                            max={limit.max}
                            step={field.step}
                            format={(value) =>
                              formatTunnelValue(value, field.step, field.unit)
                            }
                            parse={parseLooseNumber}
                            onChange={(value) =>
                              patchTunnel({ [field.key]: value })
                            }
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#0D0D10]">
                        Kunci posisi lorong
                      </p>
                      <p className="text-[11px] text-[#64646E]">
                        Lorong diam terhadap kursor. Atur belokan di slider.
                        Gulir tetap jalan.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={spiralDraft.lockPointer}
                      aria-label="Kunci posisi lorong"
                      onClick={() =>
                        patchSpiral({ lockPointer: !spiralDraft.lockPointer })
                      }
                      className={`inline-flex h-5 w-9 min-h-0 min-w-0 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 ${
                        spiralDraft.lockPointer ? 'bg-emerald-600' : 'bg-[#D5D5DC]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                          spiralDraft.lockPointer ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {spiralDraft.lockPointer ? (
                    <>
                      <SpiralSliderField
                        label="Belokan terkunci"
                        value={spiralDraft.poseX}
                        min={HERO_SPIRAL_LIMITS.poseX.min}
                        max={HERO_SPIRAL_LIMITS.poseX.max}
                        step={0.01}
                        format={(value) => `${Math.round(value * 100)}%`}
                        parse={(raw) => {
                          const parsed = parseLooseNumber(raw);
                          return parsed === null ? null : parsed / 100;
                        }}
                        onChange={(poseX) => patchSpiral({ poseX })}
                      />
                      <SpiralSliderField
                        label="Naik-turun terkunci"
                        value={spiralDraft.poseY}
                        min={HERO_SPIRAL_LIMITS.poseY.min}
                        max={HERO_SPIRAL_LIMITS.poseY.max}
                        step={0.01}
                        format={(value) => `${Math.round(value * 100)}%`}
                        parse={(raw) => {
                          const parsed = parseLooseNumber(raw);
                          return parsed === null ? null : parsed / 100;
                        }}
                        onChange={(poseY) => patchSpiral({ poseY })}
                      />
                    </>
                  ) : null}

                  <SpiralSliderField
                    label={
                      spiralDraft.lockPointer
                        ? 'Kekuatan belokan'
                        : 'Belokan ikut kursor'
                    }
                    value={spiralDraft.steer}
                    min={HERO_SPIRAL_LIMITS.steer.min}
                    max={HERO_SPIRAL_LIMITS.steer.max}
                    step={0.01}
                    format={(value) => value.toFixed(2)}
                    parse={parseLooseNumber}
                    onChange={(steer) => patchSpiral({ steer })}
                  />
                  <SpiralSliderField
                    label={
                      spiralDraft.lockPointer
                        ? 'Kekuatan naik-turun'
                        : 'Naik-turun ikut kursor'
                    }
                    value={spiralDraft.lift}
                    min={HERO_SPIRAL_LIMITS.lift.min}
                    max={HERO_SPIRAL_LIMITS.lift.max}
                    step={1}
                    format={(value) => `${value}%`}
                    parse={parseLooseNumber}
                    onChange={(lift) => patchSpiral({ lift })}
                  />
                  <SpiralSliderField
                    label="Tinggi gambar"
                    value={spiralDraft.height}
                    min={HERO_SPIRAL_LIMITS.height.min}
                    max={HERO_SPIRAL_LIMITS.height.max}
                    step={1}
                    format={(value) => `${value}%`}
                    parse={parseLooseNumber}
                    onChange={(height) => patchSpiral({ height })}
                  />
                  <SpiralSliderField
                    label="Jarak antar gambar"
                    value={spiralDraft.gap}
                    min={HERO_SPIRAL_LIMITS.gap.min}
                    max={HERO_SPIRAL_LIMITS.gap.max}
                    step={1}
                    format={(value) => `${value}%`}
                    parse={parseLooseNumber}
                    onChange={(gap) => patchSpiral({ gap })}
                  />
                  <SpiralSliderField
                    label="Kedalaman lorong"
                    value={spiralDraft.depth}
                    min={HERO_SPIRAL_LIMITS.depth.min}
                    max={HERO_SPIRAL_LIMITS.depth.max}
                    step={0.5}
                    format={(value) => String(value)}
                    parse={parseLooseNumber}
                    onChange={(depth) => patchSpiral({ depth })}
                  />
                </>
              )}
            </section>
          </div>
        </>
      )}

      <section aria-labelledby="hero-videos-heading" className="space-y-3">
        <div>
          <h3
            id="hero-videos-heading"
            className="text-sm font-semibold text-[#0D0D10]"
          >
            Rekaman tumpukan demo
          </h3>
          <p className="mt-1 text-xs text-[#64646E]">
            Dipakai gaya Tumpukan Demo. Unggah rekaman pendek tanpa suara.
            Slot kosong memakai screenshot.
          </p>
        </div>

        {notice && (
          <p role="status" className="text-xs text-emerald-700">
            {notice}
          </p>
        )}
        {loadError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-red-700"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void fetchVideos()}
              className="border-0 bg-transparent text-xs font-semibold text-red-700 hover:text-red-900"
            >
              Muat ulang
            </button>
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-[#64646E]">Memuat video hero…</p>
        ) : (
          <ul className="divide-y divide-[#E6E6EC] border-y border-[#E6E6EC]">
            {SLOTS.map((slot) => {
              const state = slots[slot] || IDLE_SLOT;
              const url = videos[slot];
              return (
                <li
                  key={slot}
                  className="flex flex-col gap-3 py-3 md:flex-row md:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {url ? (
                      <video
                        key={url}
                        src={url}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        className="h-14 w-24 shrink-0 bg-black object-cover"
                      />
                    ) : posters[slot] ? (
                      <img
                        src={posters[slot]}
                        alt={`Poster ${SLOT_LABELS[slot]}`}
                        className="h-14 w-24 shrink-0 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-24 shrink-0 items-center justify-center bg-[#F8F8F6] text-[10px] text-[#64646E]">
                        Screenshot
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0D0D10]">
                        {SLOT_LABELS[slot]}
                      </p>
                      <p className="text-[11px] text-[#64646E]">
                        {url ? 'Rekaman aktif' : 'Memakai screenshot'}
                      </p>
                      {state.busy && (
                        <p className="text-[11px] text-[#64646E]">
                          {ffmpegStatus || 'Memproses…'} {Math.round(state.progress)}%
                        </p>
                      )}
                      {state.error && (
                        <p role="alert" className="text-[11px] text-red-600">
                          {state.error}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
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
                      className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] hover:text-[#1E45FB] disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {url ? 'Ganti rekaman' : 'Unggah rekaman'}
                    </button>
                    {url && (
                      <button
                        type="button"
                        disabled={state.busy || anyBusy}
                        onClick={() => void handleDelete(slot)}
                        className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-semibold text-[#64646E] hover:text-[#DC2626] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
