import { queryD1 } from '@/lib/cloudflareD1';

/**
 * Mode Cuti (Vacation Mode) storefront owner.
 * Disimpan di D1 `platform_settings` (key `storefront_vacation_mode`),
 * dikendalikan dari Telegram bot admin (`/cuti on [pesan]`, `/cuti off`, `/cuti`),
 * dan ditampilkan sebagai banner jujur di `/harga` & `/checkout`.
 */
const VACATION_SETTINGS_KEY = 'storefront_vacation_mode';
const VACATION_CACHE_TTL_MS = 60_000;
const MAX_MESSAGE_LENGTH = 240;

export const DEFAULT_VACATION_MESSAGE =
  'Saat ini kami sedang libur operasional sementara. Pesanan tetap bisa masuk dan akan diaktifkan segera setelah kami kembali aktif.';

export interface VacationModeConfig {
  enabled: boolean;
  message: string;
  updatedAt?: string;
}

const DEFAULT_CONFIG: VacationModeConfig = {
  enabled: false,
  message: '',
};

let vacationCache: { value: VacationModeConfig; loadedAt: number } | null = null;

export function sanitizeVacationMessage(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

export function clearVacationModeCache(): void {
  vacationCache = null;
}

/**
 * Membaca status Mode Cuti dari D1 (cache 60 detik).
 * Tidak pernah melempar — kegagalan baca jatuh aman ke nonaktif.
 */
export async function getVacationMode(): Promise<VacationModeConfig> {
  if (vacationCache && Date.now() - vacationCache.loadedAt < VACATION_CACHE_TTL_MS) {
    return vacationCache.value;
  }

  let value: VacationModeConfig = DEFAULT_CONFIG;
  try {
    const rows = await queryD1<{ value: string }>(
      'SELECT value FROM platform_settings WHERE key = ? LIMIT 1',
      [VACATION_SETTINGS_KEY]
    );
    if (rows.length > 0 && rows[0].value) {
      const parsed = JSON.parse(rows[0].value) as {
        enabled?: unknown;
        message?: unknown;
        updatedAt?: unknown;
      };
      const enabled = parsed.enabled === true;
      const sanitized = sanitizeVacationMessage(parsed.message);
      value = {
        enabled,
        message: enabled ? sanitized || DEFAULT_VACATION_MESSAGE : '',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      };
    }
  } catch (err) {
    console.warn('[vacationModeService] Gagal baca mode cuti:', err);
    return DEFAULT_CONFIG;
  }

  vacationCache = { value, loadedAt: Date.now() };
  return value;
}

/**
 * Mengubah status Mode Cuti di D1 `platform_settings`.
 * Mengembalikan `{ success, config?, error? }` — tidak pernah melempar.
 */
export async function setVacationMode(
  enabled: boolean,
  message?: string
): Promise<{ success: boolean; config?: VacationModeConfig; error?: string }> {
  const now = new Date().toISOString();
  const sanitized = sanitizeVacationMessage(message);
  const nextConfig: VacationModeConfig = {
    enabled,
    message: enabled ? sanitized || DEFAULT_VACATION_MESSAGE : '',
    updatedAt: now,
  };

  try {
    await queryD1(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key)
       DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [VACATION_SETTINGS_KEY, JSON.stringify(nextConfig), now]
    );
    vacationCache = null;
    return { success: true, config: nextConfig };
  } catch (err) {
    console.error('[vacationModeService] Gagal simpan mode cuti:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal menyimpan mode cuti',
    };
  }
}
