/**
 * Konstanta, tipe, dan helper murni koridor majalah 3D.
 *
 * Diekstrak mekanis dari MagazineShowcase.tsx (v1.3.94) — tanpa
 * perubahan logika; hanya dipindah agar file komponen tidak 2.000+ baris.
 */

import { extractStoragePath } from '@/lib/urlResolver';

export const CAM_FOV = 75;
export const CAM_Z = 6;
export const VIEW_HEIGHT = 2 * CAM_Z * Math.tan((CAM_FOV * Math.PI) / 360);

export const PAGE_SEGMENTS = 24;
export const MAX_PAGES = 60;
export const THICKNESS_RATIO = 0.005;
export const OFFSET_RANGE = 250;
/** Penyesuaian #1: 512 → 1024 (sumber tangkapan layar 800px an).
    v1.3.76: 1024 → 1536 — lembaran diperbesar 720→960 design px, jadi
    sel 1024 mulai ter-upscale (~1,4×) saat lembaran terangkat. 3 gambar
    → atlas 2×2 sel = 3072² (masih di bawah ATLAS_MAX 4096). */
export const CELL_MAX = 1536;
export const ATLAS_MAX = 4096;
export const PLACEHOLDER_ASPECTS = [0.72, 1.5, 0.78, 1.33, 1.0, 1.62, 0.68, 1.2, 0.86, 1.45];

/* Default hero: tap to focus ke depan, drift halus, rasio layar 16:10.
   v1.3.76: spacing 5 → 2 & drift 1.2 → 0.62 (jarak 250px ≈ −31%, ritme
   luncur tetap ±3,5 dtk/lembaran: 0.26 / (0.12 × 0.62)). */
export const DEFAULT_VIEW = { tap: true, zoom: 5, speed: 10 };
export const DEFAULT_TRAVEL = { drift: 0.62, smoothing: 5, wave: 5 };
export const DEFAULTS = {
  pages: 20,
  spacing: 2,
  tilt: 0,
  turn: 0,
  pageWidth: 960,
  pageHeight: 600,
  scrollSens: 5,
};

export const CORRIDOR_DIM = 0.22;
export const DRAG_THRESHOLD = 10;
export const TAP_SLOP = 14;
export const TAP_MS = 900;
/** Batas jumlah mesh lapisan video aktif di koridor (kartu terdekat).
    v1.5.7: 4 → 1 — hanya SATU Video Hero diputar (lembaran ber-video
    terdekat); lembaran lain memakai poster. Beban unduh awal tetap ±1
    rekaman berapa pun jumlah template (dulu sampai 3 rekaman ±5 MB). */
export const VIDEO_LAYERS = 1;

/** v1.5.7 — HP / layar pendek (ambang sama dengan demo live layar penuh)
    atau mode hemat data → koridor tanpa Video Hero, cukup poster. */
export function prefersStaticHero(): boolean {
  if (typeof window === 'undefined') return true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  if (conn?.saveData === true) return true;
  return window.innerWidth <= 640 || window.innerHeight <= 500;
}
/** Lembaran di dekat pusat (sliver) — v1.3.56: set ke 0 agar seluruh lembaran ber-video terlapisi penuh tanpa ada yang mati di tengah. */
export const VIDEO_SKIP_CENTER = 0;

export type MagazineImage = {
  src: string;
  alt?: string;
  offsetY?: number;
  /** Alamat demo live — ditayarkan sebagai iframe di lembaran terangkat. */
  previewUrl?: string;
  /**
   * URL video preview (v1.3.49) — dari panel admin "Video Hero" (D1).
   * Kosong → TIDAK ada video (gambar screenshot statis); video default
   * bawaan tidak lagi ikut tampil (v1.3.53, permintaan owner).
   */
  previewVideo?: string;
  /**
   * `false` = demo pameran: tampil di koridor hero tetapi tombol "Pesan" di
   * overlay live disembunyikan. Sejak v1.4.0 semua template dijual, jadi
   * flag ini hanya untuk demo yang belum masuk registry checkout.
   */
  orderable?: boolean;
  /** Metadata opsional untuk panel deskripsi di samping Live Web. */
  subtitle?: string;
  badge?: string;
  audience?: string;
  description?: string;
  features?: string[];
  priceLabel?: string;
};

export interface MagazineShowcaseProps {
  images: MagazineImage[];
  background?: string;
  style?: React.CSSProperties;
  /** true saat panel section / overlay lain menutupi hero → hentikan loop WebGL. */
  paused?: boolean;
}

export type View = { tap: boolean; zoom: number; speed: number };
export type Travel = { drift: number; smoothing: number; wave: number };
export type Config = {
  images: MagazineImage[];
  pages: number;
  spacing: number;
  tilt: number;
  turn: number;
  pageWidth: number;
  pageHeight: number;
  view: View;
  scrollSens: number;
  travel: Travel;
};

export function clamp(v: number, lo: number, hi: number, fallback: number): number {
  const n = typeof v === 'number' && isFinite(v) ? v : fallback;
  return Math.max(lo, Math.min(hi, n));
}

export function srcOf(image: MagazineImage): string {
  return sameOriginMediaUrl(image?.src ?? '');
}

export function altOf(image: MagazineImage): string {
  return image?.alt ?? '';
}

export function offsetOf(entry: MagazineImage): number {
  const n = entry?.offsetY;
  return typeof n === 'number' && isFinite(n) ? n : 0;
}

export function previewUrlOf(image: MagazineImage): string {
  return image?.previewUrl ?? '';
}

/** Media lintas domain → lewat proxy same-origin `/r2/` (jalur media resmi
    repo, mendukung Range + CORS `*`). Diperlukan karena WebGL MENOLAK
    `texImage2D` untuk video/gambar lintas domain tanpa header CORS
    (SecurityError) — domain R2 publik belum tentu mengirimkannya. Key yang
    tidak dikenal (URL eksternal) dikembalikan apa adanya.

    v1.3.99 — cache-buster (`?v=<timestamp>` dari D1) WAJIB ikut di URL proxy.
    R2 key memang tanpa query (`extractStoragePath` membuangnya), tetapi
    respons `/r2/` di-cache browser 1 tahun `immutable` (lihat route R2).
    Tanpa query, video/poster yang di-upload ulang ke slot yang sama tidak
    pernah sampai ke pengunjung lama. Query hanya mengubah cache key browser,
    tidak memengaruhi objek R2 yang diambil. */
export function sameOriginMediaUrl(url: string): string {
  const key = extractStoragePath(url);
  if (!key) return url;
  const q = url.indexOf('?');
  const suffix = q >= 0 ? url.slice(q).split('#')[0] : '';
  return `/r2/${key}${suffix}`;
}

/** Video preview rekaman demo (v1.3.49, dirapikan v1.3.53): HANYA URL dari
    panel admin "Video Hero" (D1) yang diputar. Fallback video default
    bawaan (/landing/*.mp4) DIHAPUS atas permintaan owner — slot tanpa
    rekaman menampilkan gambar screenshot statis, tanpa animasi bawaan.

    v1.3.67 — **hanya URL same-origin** yang dikembalikan. Tekstur WebGL
    (`texImage2D`) MENOLAK data lintas domain tanpa CORS, dan three.js
    menelan error itu sendiri (log `THREE.WebGLState:`) sehingga tak bisa
    ditangkap `try/catch` di loop render. Proxy `/r2/` membuat media R2
    tetap same-origin; URL eksternal lain (tanpa ACAO) dilewati → lembaran
    memakai gambar poster statis, bukan video yang bikin error tiap frame. */
export function previewVideoOf(image: MagazineImage): string {
  const url = sameOriginMediaUrl(image?.previewVideo ?? '');
  if (!url || typeof window === 'undefined') return url;
  if (!/^https?:\/\//i.test(url)) return url; // relatif = same-origin
  try {
    return new URL(url).origin === window.location.origin ? url : '';
  } catch {
    return '';
  }
}

/** v1.3.82 — id template dari `previewUrl` (`/preview/os-desktop` →
    `os-desktop`), dipakai tautan "Pesan" → `/checkout?template=<id>`. */
export function templateIdOf(image: MagazineImage): string {
  const url = previewUrlOf(image);
  return url.split('?')[0].split('/').filter(Boolean).pop() ?? '';
}

/** Modulo gaya GLSL (hasil selalu non-negatif untuk y > 0). */
export function glmod(x: number, y: number): number {
  return x - y * Math.floor(x / y);
}

/** v1.3.49 — pemilih lembaran ber-video (murni, diuji unit test).
    Memakai rumus `zCorridor` yang SAMA dengan shader: pilih hingga `max`
    lembaran dengan |z| terkecil tetapi ≥ minAbs (sliver pusat dilewati). */
export function videoSlotIndices(
  scrollY: number,
  pages: number,
  pageSpacing: number,
  thickness: number,
  max: number = VIDEO_LAYERS,
  minAbs: number = 0
): number[] {
  if (!isFinite(scrollY) || pages <= 0 || pageSpacing <= 0) return [];
  const maxZ = (pages * (pageSpacing + thickness)) / 2;
  if (maxZ <= 0) return [];
  const middle = (pages - 1) / 2;
  const entries: { i: number; z: number }[] = [];
  for (let i = 0; i < pages; i++) {
    const boxCenterZ = pageSpacing * (-(i - middle));
    const z = glmod(boxCenterZ - scrollY + maxZ, 2 * maxZ) - maxZ;
    entries.push({ i, z });
  }
  entries.sort((a, b) => Math.abs(a.z) - Math.abs(b.z));
  const out: number[] = [];
  for (const e of entries) {
    if (Math.abs(e.z) < minAbs) continue;
    out.push(e.i);
    if (out.length >= max) break;
  }
  return out;
}

/** Buka demo di tab baru (jalur fallback statis & nav keyboard). */
export function openDemo(image: MagazineImage) {
  const url = previewUrlOf(image);
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

export function power2InOut(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Konfigurasi hero — dibangun di dalam effect (aturan React Compiler:
    objek config tidak boleh menulis ref saat render). */
export function makeConfig(images: MagazineImage[]): Config {
  return {
    images,
    pages: DEFAULTS.pages,
    spacing: DEFAULTS.spacing,
    tilt: DEFAULTS.tilt,
    turn: DEFAULTS.turn,
    pageWidth: DEFAULTS.pageWidth,
    pageHeight: DEFAULTS.pageHeight,
    view: DEFAULT_VIEW,
    scrollSens: DEFAULTS.scrollSens,
    travel: DEFAULT_TRAVEL,
  };
}

export function settingsFor(cfg: Config, viewWidthPx: number, viewHeightPx: number) {
  const worldPerPx = VIEW_HEIGHT / Math.max(1, viewHeightPx);
  const viewAspect = Math.max(1, viewWidthPx) / Math.max(1, viewHeightPx);
  const pageWidthPx = clamp(cfg.pageWidth, 40, 1200, DEFAULTS.pageWidth);
  const pageHeightPx = clamp(cfg.pageHeight, 40, 1600, DEFAULTS.pageHeight);
  const pageWidth = pageWidthPx * worldPerPx;
  const pageHeight = pageHeightPx * worldPerPx;
  const spacing = clamp(cfg.spacing, 0, 10, DEFAULTS.spacing);
  const drift = clamp(cfg.travel.drift, -10, 10, DEFAULT_TRAVEL.drift);
  const smoothing = clamp(cfg.travel.smoothing, 0, 10, DEFAULT_TRAVEL.smoothing);
  const wave = clamp(cfg.travel.wave, 0, 10, DEFAULT_TRAVEL.wave);

  const focusZ = Math.min(CAM_Z * 0.55, pageWidth * 0.75);
  const planeHeight = (VIEW_HEIGHT * (CAM_Z - focusZ)) / CAM_Z;
  const planeWidth = planeHeight * viewAspect;
  const fill = 0.6 + clamp(cfg.view.zoom, 0, 10, DEFAULT_VIEW.zoom) * 0.04;

  return {
    pageWidth,
    pageHeight,
    pageWidthPx,
    pageHeightPx,
    worldPerPx,
    pages: Math.round(clamp(cfg.pages, 4, MAX_PAGES, DEFAULTS.pages)),
    pageSpacing: pageWidth * (0.1 + spacing * 0.08),
    thickness: pageWidth * THICKNESS_RATIO,
    tilt: (clamp(cfg.tilt, -45, 45, DEFAULTS.tilt) * Math.PI) / 180,
    turn: (clamp(cfg.turn, -60, 60, DEFAULTS.turn) * Math.PI) / 180,
    wave: pageWidth * 0.04 * wave,
    lerp: 0.35 * Math.pow(0.82, smoothing),
    wheel: 0.4 + clamp(cfg.scrollSens, 0, 10, DEFAULTS.scrollSens) * 0.16,
    driftPerSecond: drift * pageWidth * 0.12,
    tapToView: cfg.view.tap !== false,
    focusZ,
    focusScale: Math.min(
      (planeHeight * fill) / pageHeight,
      (planeWidth * fill) / pageWidth
    ),
    viewDuration: 1.6 - clamp(cfg.view.speed, 0, 10, DEFAULT_VIEW.speed) * 0.13,
  };
}
