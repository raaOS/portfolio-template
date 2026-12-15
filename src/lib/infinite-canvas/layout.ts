/**
 * Logika tata letak murni Infinite Canvas (dipakai editor, migrasi, renderer).
 */
import type { CardAttachmentStyle } from '@/types/about';

export interface CanvasWorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface CanvasCardPlacement {
  offsetX: number;
  offsetY: number;
  rotate: number;
  attachment?: CardAttachmentStyle;
}

/** Sebaran kartu ±740 × ±620 → bounds memberi margin nyaman. */
export const CANVAS_WORLD_BOUNDS: CanvasWorldBounds = {
  minX: -1200,
  maxX: 1200,
  minY: -1000,
  maxY: 1000,
};

export const DEFAULT_CANVAS_ZOOM = 0.85;
export const MIN_CANVAS_ZOOM = 0.25;
export const MAX_CANVAS_ZOOM = 2.5;
export const MIN_DEFAULT_ZOOM = 0.4;
export const MAX_DEFAULT_ZOOM = 1.5;
export const DEFAULT_ZOOM_STEP = 0.05;

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeAngle(value: number): number {
  return ((value + 180) % 360 + 360) % 360 - 180;
}

/** Normalisasi nilai zoom awal; nilai tidak valid jatuh ke default 85%. */
export function normalizeDefaultZoom(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_CANVAS_ZOOM;
  }
  return clampNumber(value, MIN_DEFAULT_ZOOM, MAX_DEFAULT_ZOOM);
}

export function clampCanvasPosition(
  x: number,
  y: number,
  bounds: CanvasWorldBounds = CANVAS_WORLD_BOUNDS
): { x: number; y: number } {
  return {
    x: clampNumber(x, bounds.minX, bounds.maxX),
    y: clampNumber(y, bounds.minY, bounds.maxY),
  };
}

/**
 * Offset kamera dijaga supaya titik pusat viewport tidak keluar dari bounds.
 * Transform kanvas: `translate(offset) scale(zoom)`, center dunia = -offset/zoom.
 */
export function clampCameraOffset(
  offset: { x: number; y: number },
  zoom: number,
  bounds: CanvasWorldBounds = CANVAS_WORLD_BOUNDS
): { x: number; y: number } {
  const safeZoom = zoom > 0 ? zoom : 1;
  return {
    x: clampNumber(offset.x, -bounds.maxX * safeZoom, -bounds.minX * safeZoom),
    y: clampNumber(offset.y, -bounds.maxY * safeZoom, -bounds.minY * safeZoom),
  };
}

/** Seed formasi kanonis yang dipakai preview & scaffold. */
export const CANONICAL_CANVAS_SEED = 1;

const SPREAD_X = 980;
const SPREAD_Y = 600;
const MIN_X_GAP = 335;
const MIN_Y_GAP = 470;
const ROTATE_MIN = 4;
const ROTATE_MAX = 12;
const MAX_ATTEMPTS = 60000;
const SEED_RETRIES = 100;

/** Fallback deterministik bila seluruh seed percobaan gagal (sangat jarang). */
const FALLBACK_LAYOUT: CanvasCardPlacement[] = [
  { offsetX: 586, offsetY: -360, rotate: -5.9 },
  { offsetX: 742, offsetY: 481, rotate: 7.3 },
  { offsetX: -636, offsetY: -548, rotate: 6.8 },
  { offsetX: -590, offsetY: 9, rotate: 5.2 },
  { offsetX: 76, offsetY: -339, rotate: 8.7 },
  { offsetX: -713, offsetY: 500, rotate: 10.5 },
  { offsetX: -106, offsetY: 317, rotate: 10.9 },
  { offsetX: 987, offsetY: -105, rotate: -10.2 },
  { offsetX: -978, offsetY: -171, rotate: -10.8 },
  { offsetX: 341, offsetY: 430, rotate: 7 },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distribusi triangular: sedikit lebih rapat ke tengah, tetap acak. */
function sampleTriangular(random: () => number, min: number, max: number) {
  const u = (random() + random()) / 2;
  return min + u * (max - min);
}

function generateLayout(count: number, seed: number): CanvasCardPlacement[] | null {
  const random = mulberry32(seed);
  const placements: CanvasCardPlacement[] = [];

  for (let attempt = 0; attempt < MAX_ATTEMPTS && placements.length < count; attempt += 1) {
    const rawX = sampleTriangular(random, -SPREAD_X, SPREAD_X);
    const rawY = sampleTriangular(random, -SPREAD_Y, SPREAD_Y);

    // Area centerpiece (nama + status) harus tetap kosong.
    if (Math.abs(rawX) < 380 && Math.abs(rawY) < 300) continue;
    // Area dock bawah-tengah jangan ditutupi kartu.
    if (Math.abs(rawX) < 320 && rawY > 330) continue;

    const { x, y } = clampCanvasPosition(rawX, rawY);

    const overlaps = placements.some(
      (p) => Math.abs(p.offsetX - x) < MIN_X_GAP && Math.abs(p.offsetY - y) < MIN_Y_GAP
    );
    if (overlaps) continue;

    const sign = random() < 0.5 ? -1 : 1;
    const rotate =
      Math.round(sign * (ROTATE_MIN + random() * (ROTATE_MAX - ROTATE_MIN)) * 10) / 10;

    placements.push({
      offsetX: Math.round(x),
      offsetY: Math.round(y),
      rotate,
    });
  }

  return placements.length === count ? placements : null;
}

/**
 * Buat susunan kartu acak-deterministik. Seed yang gagal (tabrakan terus)
 * dicoba dengan seed berikutnya agar hasilnya selalu lengkap.
 */
export function createScatteredLayout(
  count: number,
  seed: number = CANONICAL_CANVAS_SEED
): CanvasCardPlacement[] {
  const desired = Math.max(1, Math.min(count, FALLBACK_LAYOUT.length));

  for (let i = 0; i < SEED_RETRIES; i += 1) {
    const layout = generateLayout(desired, seed + i);
    if (layout) return layout;
  }

  return FALLBACK_LAYOUT.slice(0, desired);
}

/** Lebar frame kartu di viewport desktop agar EditorCard presisi dengan CanvasProject. */
export function resolveCardDesktopWidthPx(aspectRatio: string): number {
  const parts = aspectRatio.split('/');
  let ratioVal = 0.8;
  if (parts.length === 2) {
    const w = parseFloat(parts[0]);
    const h = parseFloat(parts[1]);
    if (w > 0 && h > 0) ratioVal = w / h;
  }
  if (ratioVal < 0.65) return 224;
  if (ratioVal <= 1.0) return 288;
  return 320;
}

export interface CanvasCenterpieceData {
  name: string;
  role?: string;
  skills: string[];
  projectCount: number;
  email?: string;
  location?: string;
  isAvailable: boolean;
  availabilityText: string;
  isEmpty: boolean;
}

export function resolveCanvasCenterpieceData(params: {
  siteTitle?: string | null;
  heroTitle?: string | null;
  mottoBadge?: string | null;
  availabilityStatus?: string | null;
  availabilityText?: string | null;
  hardSkills?: Array<{ name: string; isActive?: boolean }> | null;
  projectCount: number;
  cardCount: number;
  email?: string | null;
  location?: string | null;
  locale?: 'id' | 'en';
}): CanvasCenterpieceData {
  const profileName = params.siteTitle || 'Portfolio';
  const candidateRole =
    params.heroTitle && params.heroTitle !== profileName ? params.heroTitle : params.mottoBadge;

  let role: string | undefined;
  if (candidateRole) {
    const normalized = candidateRole.trim().toLowerCase();
    const generic = normalized === 'portfolio' || normalized === 'portofolio';
    if (!generic && normalized !== profileName.trim().toLowerCase()) {
      role = candidateRole;
    }
  }

  const isAvailable = params.availabilityStatus !== 'booked';
  const isEnglish = params.locale === 'en';
  const availabilityText =
    params.availabilityText ||
    (isEnglish
      ? isAvailable
        ? 'Available for new projects'
        : 'Currently booked'
      : isAvailable
        ? 'Tersedia untuk proyek baru'
        : 'Sedang penuh');

  const skills = Array.isArray(params.hardSkills)
    ? params.hardSkills
        .filter((skill) => skill.isActive !== false)
        .slice(0, 3)
        .map((skill) => skill.name)
    : [];

  return {
    name: profileName,
    role,
    skills,
    projectCount: params.projectCount,
    email: params.email || undefined,
    location: params.location || undefined,
    isAvailable,
    availabilityText,
    isEmpty: params.cardCount === 0,
  };
}
