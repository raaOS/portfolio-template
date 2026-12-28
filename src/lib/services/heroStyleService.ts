/**
 * Service Gaya Hero Homepage (v1.6.25) — pilihan tampilan hero halaman
 * jualan storefront milik owner:
 *
 * - `stack`  : koridor majalah WebGL (`MagazineShowcase`) — default lama.
 * - `spiral` : galeri Spiral Museum Ramp (variasi 8 Depth Scroll).
 * - `tunnel` : lorong Warp Speed Picture Tunnel (variasi 4 Depth Scroll).
 *
 * Owner-mode ONLY: data bisnis/penjualan owner, bukan konten klien. Disimpan
 * di D1 `platform_settings` key `hero_style` sebagai JSON
 * `{ style, updatedAt, spiral, tunnel }`. Pembacaan di-cache 60 detik dan TIDAK PERNAH
 * melempar: nilai kosong/rusak/tidak dikenal/D1 mati jatuh ke `stack` +
 * setting lorong default sehingga hero tidak pernah kosong. Kegagalan query
 * tidak di-cache.
 */
import { queryD1 } from '@/lib/cloudflareD1';

const SETTINGS_KEY = 'hero_style';
const CACHE_TTL_MS = 60_000;

export const HERO_STYLES = ['stack', 'spiral', 'tunnel'] as const;
export type HeroStyle = (typeof HERO_STYLES)[number];
export const DEFAULT_HERO_STYLE: HeroStyle = 'stack';

export interface HeroSpiralSettings {
  lockPointer: boolean;
  steer: number;
  lift: number;
  poseX: number;
  poseY: number;
  height: number;
  gap: number;
  depth: number;
}

export const DEFAULT_HERO_SPIRAL: HeroSpiralSettings = {
  lockPointer: false,
  steer: 0.5,
  lift: 180,
  poseX: 0,
  poseY: 0,
  height: 75,
  gap: 20,
  depth: 16,
};

export const HERO_SPIRAL_LIMITS = {
  steer: { min: 0, max: 0.6 },
  lift: { min: 0, max: 300 },
  poseX: { min: -1, max: 1 },
  poseY: { min: -1, max: 1 },
  height: { min: 20, max: 90 },
  gap: { min: 0, max: 100 },
  depth: { min: 2, max: 16 },
} as const;

/** Nilai default = panel variasi 4 (index4.js), size mengikuti tangkapan owner (20%). */
export interface HeroTunnelSettings {
  perspective: number;
  originX: number;
  originY: number;
  curve: number;
  followLag: number;
  hollow: number;
  size: number;
  landscapes: number;
  spread: number;
  spacing: number;
  bow: number;
  wobble: number;
  focus: number;
  range: number;
  blur: number;
  depth: number;
  distance: number;
  smooth: number;
  boost: number;
  windup: number;
  windupTime: number;
  boostLag: number;
  slowLag: number;
  streak: number;
  streakDelay: number;
}

export const DEFAULT_HERO_TUNNEL: HeroTunnelSettings = {
  perspective: 800,
  originX: 50,
  originY: 50,
  curve: 70,
  followLag: 0.6,
  hollow: 80,
  size: 20,
  landscapes: 40,
  spread: 100,
  spacing: 5,
  bow: 60,
  wobble: 60,
  focus: 35,
  range: 26,
  blur: 10,
  depth: 110,
  distance: 30,
  smooth: 0.5,
  boost: 500,
  windup: 30,
  windupTime: 0.35,
  boostLag: 0.6,
  slowLag: 1.6,
  streak: 40,
  streakDelay: 0.2,
};

export const HERO_TUNNEL_LIMITS = {
  perspective: { min: 200, max: 2000 },
  originX: { min: 0, max: 100 },
  originY: { min: 0, max: 100 },
  curve: { min: 0, max: 150 },
  followLag: { min: 0.05, max: 2 },
  hollow: { min: 0, max: 90 },
  size: { min: 5, max: 80 },
  landscapes: { min: 0, max: 100 },
  spread: { min: 20, max: 300 },
  spacing: { min: 1, max: 30 },
  bow: { min: 0, max: 100 },
  wobble: { min: 0, max: 100 },
  focus: { min: 5, max: 95 },
  range: { min: 0, max: 90 },
  blur: { min: 0, max: 30 },
  depth: { min: 20, max: 159 },
  distance: { min: 10, max: 400 },
  smooth: { min: 0.05, max: 1.5 },
  boost: { min: 0, max: 1500 },
  windup: { min: 0, max: 100 },
  windupTime: { min: 0.05, max: 1 },
  boostLag: { min: 0.05, max: 2 },
  slowLag: { min: 0.05, max: 4 },
  streak: { min: 0, max: 120 },
  streakDelay: { min: 0, max: 1.5 },
} as const;

export const HERO_TUNNEL_KEYS = Object.keys(
  DEFAULT_HERO_TUNNEL
) as Array<keyof HeroTunnelSettings>;

export interface HeroAppearance {
  style: HeroStyle;
  spiral: HeroSpiralSettings;
  tunnel: HeroTunnelSettings;
}

let cache: { value: HeroAppearance; loadedAt: number } | null = null;

export function isHeroStyle(value: unknown): value is HeroStyle {
  return (
    typeof value === 'string' &&
    (HERO_STYLES as readonly string[]).includes(value)
  );
}

export function validateHeroStyle(value: unknown): {
  valid: boolean;
  value?: HeroStyle;
  error?: string;
} {
  if (isHeroStyle(value)) return { valid: true, value };
  return {
    valid: false,
    error: 'Gaya hero tidak dikenal. Pilih "stack", "spiral", atau "tunnel".',
  };
}

const clamp = (min: number, max: number, value: number) =>
  Math.min(max, Math.max(min, value));

function readNumber(value: unknown, fallback: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return value;
}

/** Baca aman: nilai rusak/di luar batas jatuh ke default atau di-clamp. */
export function normalizeHeroSpiral(value: unknown): HeroSpiralSettings {
  const src =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  const steer = readNumber(src.steer, DEFAULT_HERO_SPIRAL.steer);
  const lift = readNumber(src.lift, DEFAULT_HERO_SPIRAL.lift);
  const poseX = readNumber(src.poseX, DEFAULT_HERO_SPIRAL.poseX);
  const poseY = readNumber(src.poseY, DEFAULT_HERO_SPIRAL.poseY);
  const height = readNumber(src.height, DEFAULT_HERO_SPIRAL.height);
  const gap = readNumber(src.gap, DEFAULT_HERO_SPIRAL.gap);
  const depth = readNumber(src.depth, DEFAULT_HERO_SPIRAL.depth);
  return {
    lockPointer: src.lockPointer === true,
    steer: clamp(
      HERO_SPIRAL_LIMITS.steer.min,
      HERO_SPIRAL_LIMITS.steer.max,
      steer ?? DEFAULT_HERO_SPIRAL.steer
    ),
    lift: clamp(
      HERO_SPIRAL_LIMITS.lift.min,
      HERO_SPIRAL_LIMITS.lift.max,
      lift ?? DEFAULT_HERO_SPIRAL.lift
    ),
    poseX: clamp(
      HERO_SPIRAL_LIMITS.poseX.min,
      HERO_SPIRAL_LIMITS.poseX.max,
      poseX ?? DEFAULT_HERO_SPIRAL.poseX
    ),
    poseY: clamp(
      HERO_SPIRAL_LIMITS.poseY.min,
      HERO_SPIRAL_LIMITS.poseY.max,
      poseY ?? DEFAULT_HERO_SPIRAL.poseY
    ),
    height: clamp(
      HERO_SPIRAL_LIMITS.height.min,
      HERO_SPIRAL_LIMITS.height.max,
      height ?? DEFAULT_HERO_SPIRAL.height
    ),
    gap: clamp(
      HERO_SPIRAL_LIMITS.gap.min,
      HERO_SPIRAL_LIMITS.gap.max,
      gap ?? DEFAULT_HERO_SPIRAL.gap
    ),
    depth: clamp(
      HERO_SPIRAL_LIMITS.depth.min,
      HERO_SPIRAL_LIMITS.depth.max,
      depth ?? DEFAULT_HERO_SPIRAL.depth
    ),
  };
}

export function validateHeroSpiral(value: unknown): {
  valid: boolean;
  value?: HeroSpiralSettings;
  error?: string;
} {
  if (!value || typeof value !== 'object') {
    return { valid: false, error: 'Setting lorong tidak valid.' };
  }
  const src = value as Record<string, unknown>;
  if (typeof src.lockPointer !== 'boolean') {
    return { valid: false, error: 'Kunci posisi lorong harus nyala atau mati.' };
  }
  const fields: Array<keyof typeof HERO_SPIRAL_LIMITS> = [
    'steer',
    'lift',
    'poseX',
    'poseY',
    'height',
    'gap',
    'depth',
  ];
  for (const key of fields) {
    const raw = src[key];
    const limit = HERO_SPIRAL_LIMITS[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return { valid: false, error: `Nilai ${key} tidak valid.` };
    }
    if (raw < limit.min || raw > limit.max) {
      return {
        valid: false,
        error: `Nilai ${key} harus antara ${limit.min} dan ${limit.max}.`,
      };
    }
  }
  return {
    valid: true,
    value: {
      lockPointer: src.lockPointer,
      steer: src.steer as number,
      lift: src.lift as number,
      poseX: src.poseX as number,
      poseY: src.poseY as number,
      height: src.height as number,
      gap: src.gap as number,
      depth: src.depth as number,
    },
  };
}

export function heroSpiralEquals(
  a: HeroSpiralSettings,
  b: HeroSpiralSettings
): boolean {
  return (
    a.lockPointer === b.lockPointer &&
    a.steer === b.steer &&
    a.lift === b.lift &&
    a.poseX === b.poseX &&
    a.poseY === b.poseY &&
    a.height === b.height &&
    a.gap === b.gap &&
    a.depth === b.depth
  );
}

export function normalizeHeroTunnel(value: unknown): HeroTunnelSettings {
  const src =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  const next = { ...DEFAULT_HERO_TUNNEL };
  for (const key of HERO_TUNNEL_KEYS) {
    const raw = readNumber(src[key], DEFAULT_HERO_TUNNEL[key]);
    const limit = HERO_TUNNEL_LIMITS[key];
    next[key] = clamp(
      limit.min,
      limit.max,
      raw ?? DEFAULT_HERO_TUNNEL[key]
    );
  }
  return next;
}

export function validateHeroTunnel(value: unknown): {
  valid: boolean;
  value?: HeroTunnelSettings;
  error?: string;
} {
  if (!value || typeof value !== 'object') {
    return { valid: false, error: 'Setting tunnel tidak valid.' };
  }
  const src = value as Record<string, unknown>;
  for (const key of HERO_TUNNEL_KEYS) {
    const raw = src[key];
    const limit = HERO_TUNNEL_LIMITS[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return { valid: false, error: `Nilai ${key} tidak valid.` };
    }
    if (raw < limit.min || raw > limit.max) {
      return {
        valid: false,
        error: `Nilai ${key} harus antara ${limit.min} dan ${limit.max}.`,
      };
    }
  }
  return { valid: true, value: normalizeHeroTunnel(src) };
}

export function heroTunnelEquals(
  a: HeroTunnelSettings,
  b: HeroTunnelSettings
): boolean {
  return HERO_TUNNEL_KEYS.every((key) => a[key] === b[key]);
}

/** Bersihkan cache baca (unit test; update memanggil ini otomatis). */
export function clearHeroStyleCache(): void {
  cache = null;
}

function parseStored(raw: string | undefined): HeroAppearance {
  const fallback: HeroAppearance = {
    style: DEFAULT_HERO_STYLE,
    spiral: { ...DEFAULT_HERO_SPIRAL },
    tunnel: { ...DEFAULT_HERO_TUNNEL },
  };
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as {
      style?: unknown;
      spiral?: unknown;
      tunnel?: unknown;
    } | null;
    const check = validateHeroStyle(parsed?.style);
    return {
      style: check.valid && check.value ? check.value : DEFAULT_HERO_STYLE,
      spiral: normalizeHeroSpiral(parsed?.spiral),
      tunnel: normalizeHeroTunnel(parsed?.tunnel),
    };
  } catch {
    return fallback;
  }
}

async function loadAppearance(): Promise<HeroAppearance> {
  if (cache && Date.now() - cache.loadedAt < CACHE_TTL_MS) return cache.value;

  try {
    const rows = await queryD1<{ value: string }>(
      'SELECT value FROM platform_settings WHERE key = ? LIMIT 1',
      [SETTINGS_KEY]
    );
    const value = parseStored(rows[0]?.value);
    cache = { value, loadedAt: Date.now() };
    return value;
  } catch (err) {
    console.warn('[heroStyleService] Gagal baca gaya hero, pakai default:', err);
    return {
      style: DEFAULT_HERO_STYLE,
      spiral: { ...DEFAULT_HERO_SPIRAL },
      tunnel: { ...DEFAULT_HERO_TUNNEL },
    };
  }
}

/**
 * Membaca gaya hero tersimpan (cache 60 detik). Tidak pernah melempar —
 * fallback aman `stack`.
 */
export async function getHeroStyle(): Promise<HeroStyle> {
  const appearance = await loadAppearance();
  return appearance.style;
}

/** Setting lorong spiral. Tidak pernah melempar — fallback default. */
export async function getHeroSpiralSettings(): Promise<HeroSpiralSettings> {
  const appearance = await loadAppearance();
  return appearance.spiral;
}

export async function getHeroAppearance(): Promise<HeroAppearance> {
  return loadAppearance();
}

async function readAppearanceForWrite(): Promise<HeroAppearance | null> {
  try {
    const rows = await queryD1<{ value: string }>(
      'SELECT value FROM platform_settings WHERE key = ? LIMIT 1',
      [SETTINGS_KEY]
    );
    return parseStored(rows[0]?.value);
  } catch (err) {
    console.error('[heroStyleService] Gagal baca gaya hero sebelum simpan:', err);
    return null;
  }
}

async function writeAppearance(
  style: HeroStyle,
  spiral: HeroSpiralSettings,
  tunnel: HeroTunnelSettings
): Promise<{
  success: boolean;
  error?: string;
  style?: HeroStyle;
  spiral?: HeroSpiralSettings;
  tunnel?: HeroTunnelSettings;
}> {
  try {
    const now = new Date().toISOString();
    await queryD1(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key)
       DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [
        SETTINGS_KEY,
        JSON.stringify({ style, spiral, tunnel, updatedAt: now }),
        now,
      ]
    );
    cache = null;
    return { success: true, style, spiral, tunnel };
  } catch (err) {
    console.error('[heroStyleService] Gagal simpan gaya hero:', err);
    return { success: false, error: 'Gagal menyimpan gaya hero.' };
  }
}

/**
 * Menyimpan gaya hero (upsert ke key `hero_style`). Tidak pernah melempar;
 * setting lorong yang sudah tersimpan dipertahankan.
 */
export async function updateHeroStyle(
  value: unknown
): Promise<{ success: boolean; error?: string; style?: HeroStyle }> {
  const check = validateHeroStyle(value);
  if (!check.valid || !check.value) {
    return { success: false, error: check.error || 'Gaya hero tidak valid.' };
  }

  const current = await readAppearanceForWrite();
  if (!current) {
    return { success: false, error: 'Gagal menyimpan gaya hero.' };
  }
  const written = await writeAppearance(check.value, current.spiral, current.tunnel);
  if (!written.success) return { success: false, error: written.error };
  return { success: true, style: written.style };
}

/** Simpan gaya + setting lorong sekaligus. */
export async function updateHeroAppearance(input: {
  style?: unknown;
  spiral?: unknown;
  tunnel?: unknown;
}): Promise<{
  success: boolean;
  error?: string;
  style?: HeroStyle;
  spiral?: HeroSpiralSettings;
  tunnel?: HeroTunnelSettings;
}> {
  const current = await readAppearanceForWrite();
  if (!current) {
    return { success: false, error: 'Gagal menyimpan gaya hero.' };
  }
  let style = current.style;
  let spiral = current.spiral;
  let tunnel = current.tunnel;

  if (input.style !== undefined) {
    const check = validateHeroStyle(input.style);
    if (!check.valid || !check.value) {
      return { success: false, error: check.error || 'Gaya hero tidak valid.' };
    }
    style = check.value;
  }

  if (input.spiral !== undefined) {
    const check = validateHeroSpiral(input.spiral);
    if (!check.valid || !check.value) {
      return {
        success: false,
        error: check.error || 'Setting lorong tidak valid.',
      };
    }
    spiral = check.value;
  }

  if (input.tunnel !== undefined) {
    const check = validateHeroTunnel(input.tunnel);
    if (!check.valid || !check.value) {
      return {
        success: false,
        error: check.error || 'Setting tunnel tidak valid.',
      };
    }
    tunnel = check.value;
  }

  if (
    input.style === undefined &&
    input.spiral === undefined &&
    input.tunnel === undefined
  ) {
    return { success: false, error: 'Tidak ada perubahan gaya hero.' };
  }

  return writeAppearance(style, spiral, tunnel);
}
