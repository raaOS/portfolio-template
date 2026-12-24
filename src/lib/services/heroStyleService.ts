/**
 * Service Gaya Hero Homepage (v1.6.25) — pilihan tampilan hero halaman
 * jualan storefront milik owner:
 *
 * - `stack`  : koridor majalah WebGL (`MagazineShowcase`) — default lama.
 * - `spiral` : galeri Spiral Museum Ramp (variasi 8 Depth Scroll).
 *
 * Owner-mode ONLY: data bisnis/penjualan owner, bukan konten klien. Disimpan
 * di D1 `platform_settings` key `hero_style` sebagai JSON
 * `{ style, updatedAt }`. Pembacaan di-cache 60 detik dan TIDAK PERNAH
 * melempar: nilai kosong/rusak/tidak dikenal/D1 mati jatuh ke `stack`
 * sehingga hero tidak pernah kosong. Kegagalan query tidak di-cache.
 */
import { queryD1 } from '@/lib/cloudflareD1';

const SETTINGS_KEY = 'hero_style';
const CACHE_TTL_MS = 60_000;

export const HERO_STYLES = ['stack', 'spiral'] as const;
export type HeroStyle = (typeof HERO_STYLES)[number];
export const DEFAULT_HERO_STYLE: HeroStyle = 'stack';

let cache: { value: HeroStyle; loadedAt: number } | null = null;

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
    error: 'Gaya hero tidak dikenal. Pilih "stack" atau "spiral".',
  };
}

/** Bersihkan cache baca (unit test; update memanggil ini otomatis). */
export function clearHeroStyleCache(): void {
  cache = null;
}

/**
 * Membaca gaya hero tersimpan (cache 60 detik). Tidak pernah melempar —
 * fallback aman `stack`.
 */
export async function getHeroStyle(): Promise<HeroStyle> {
  if (cache && Date.now() - cache.loadedAt < CACHE_TTL_MS) return cache.value;

  try {
    const rows = await queryD1<{ value: string }>(
      'SELECT value FROM platform_settings WHERE key = ? LIMIT 1',
      [SETTINGS_KEY]
    );
    let value: HeroStyle = DEFAULT_HERO_STYLE;
    if (rows.length > 0 && rows[0].value) {
      const parsed = JSON.parse(rows[0].value) as { style?: unknown } | null;
      const check = validateHeroStyle(parsed?.style);
      if (check.valid && check.value) value = check.value;
    }
    cache = { value, loadedAt: Date.now() };
    return value;
  } catch (err) {
    // Kegagalan query/parse TIDAK di-cache (bisa transien).
    console.warn('[heroStyleService] Gagal baca gaya hero, pakai default:', err);
    return DEFAULT_HERO_STYLE;
  }
}

/**
 * Menyimpan gaya hero (upsert ke key `hero_style`). Tidak pernah melempar;
 * mengembalikan `{ success, error?, style? }`. Sukses membersihkan cache.
 */
export async function updateHeroStyle(
  value: unknown
): Promise<{ success: boolean; error?: string; style?: HeroStyle }> {
  const check = validateHeroStyle(value);
  if (!check.valid || !check.value) {
    return { success: false, error: check.error || 'Gaya hero tidak valid.' };
  }

  try {
    const now = new Date().toISOString();
    await queryD1(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key)
       DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [
        SETTINGS_KEY,
        JSON.stringify({ style: check.value, updatedAt: now }),
        now,
      ]
    );
    cache = null;
    return { success: true, style: check.value };
  } catch (err) {
    console.error('[heroStyleService] Gagal simpan gaya hero:', err);
    return { success: false, error: 'Gagal menyimpan gaya hero.' };
  }
}
