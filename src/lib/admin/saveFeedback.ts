/**
 * Helper terpusat untuk status simpan dan pesan error berbahasa Indonesia yang jujur
 * di seluruh form Workspace CRUD.
 */

export type SaveBarStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface SaveResult {
  ok: boolean;
  error?: string;
  status?: number;
  superseded?: boolean;
}

/**
 * Menerjemahkan error jaringan / HTTP status / payload API menjadi alasan gagal
 * yang singkat, jujur, dan langsung dipahami pengguna awam.
 */
export function formatSaveError(error: unknown, httpStatus?: number, serverDetail?: string): string {
  const detail = serverDetail?.trim();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Koneksi internet terputus. Periksa jaringanmu lalu klik Coba Lagi.';
  }

  if (httpStatus === 401) {
    return 'Sesi login sudah berakhir. Silakan login ulang di tab baru lalu klik Coba Lagi.';
  }
  if (httpStatus === 403) {
    return 'Akses ditolak karena token keamanan berubah. Muat ulang halaman lalu coba lagi.';
  }
  if (httpStatus === 413) {
    return 'Ukuran data terlalu besar untuk disimpan. Kurangi isi atau ukuran media lalu coba lagi.';
  }
  if (httpStatus === 429) {
    return 'Terlalu banyak permintaan simpan sekaligus. Tunggu beberapa detik lalu klik Coba Lagi.';
  }
  if (httpStatus === 400 || httpStatus === 422) {
    return detail
      ? `Data tidak valid: ${detail}`
      : 'Ada kolom yang belum sesuai format. Periksa kembali isianmu lalu coba lagi.';
  }
  if (typeof httpStatus === 'number' && httpStatus >= 500) {
    return `Server sedang mengalami gangguan (HTTP ${httpStatus}). Tunggu sebentar lalu klik Coba Lagi.`;
  }

  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'Waktu simpan habis (timeout). Periksa koneksi internet lalu klik Coba Lagi.';
  }

  if (error instanceof TypeError) {
    const msg = error.message.toLowerCase();
    if (msg.includes('fetch') || msg.includes('network') || msg.includes('load failed')) {
      return 'Gagal terhubung ke server. Periksa koneksi internetmu lalu klik Coba Lagi.';
    }
  }

  if (detail) {
    return detail;
  }

  if (error instanceof Error && error.message.trim()) {
    const raw = error.message.trim();
    if (/failed to fetch|networkerror|network error/i.test(raw)) {
      return 'Gagal terhubung ke server. Periksa koneksi internetmu lalu klik Coba Lagi.';
    }
    return raw;
  }

  return 'Gagal menyimpan perubahan. Periksa koneksi lalu klik Coba Lagi.';
}

/**
 * Ekstrak path & pesan isu pertama dari payload `details` Zod (bisa berupa array issues atau object `.format()`).
 */
function extractFirstValidationDetail(details: unknown): string | null {
  if (Array.isArray(details) && details.length > 0) {
    const first = details[0] as { path?: unknown[]; message?: unknown };
    const path = Array.isArray(first?.path) && first.path.length > 0 ? first.path.join('.') : '';
    const message = typeof first?.message === 'string' ? first.message : '';
    if (path && message) return `${path}: ${message}`;
    if (message) return message;
  }
  if (details && typeof details === 'object') {
    const entries = Object.entries(details as Record<string, unknown>);
    for (const [key, value] of entries) {
      if (key === '_errors') continue;
      if (value && typeof value === 'object') {
        const errors = (value as { _errors?: unknown[] })._errors;
        if (Array.isArray(errors) && typeof errors[0] === 'string' && errors[0]) {
          return `${key}: ${errors[0]}`;
        }
        const nested = extractFirstValidationDetail(value);
        if (nested) return `${key}.${nested}`;
      }
    }
  }
  return null;
}

/**
 * Ekstrak pesan detail dari body JSON error API (jika ada).
 */
export async function extractApiErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      error?: string;
      message?: string;
      details?: unknown;
    };
    const fieldDetail = extractFirstValidationDetail(payload?.details);
    const raw = payload?.error || payload?.message;
    const combined =
      fieldDetail && typeof raw === 'string' && /^validation failed|invalid .* payload/i.test(raw)
        ? fieldDetail
        : typeof raw === 'string'
          ? raw
          : fieldDetail || undefined;
    return formatSaveError(null, response.status, combined);
  } catch {
    return formatSaveError(null, response.status);
  }
}
