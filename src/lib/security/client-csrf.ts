/**
 * Client-side CSRF token utility.
 *
 * Membaca CSRF token dari cookie `csrf_token` yang di-set server. Selalu
 * dibaca segar (tanpa cache modul) karena cookie bisa diperbarui/diterbitkan
 * ulang server (mis. setelah cookie kedaluwarsa lalu `/api/auth/check-auth`
 * memasang token baru). Cache lama membuat header `x-csrf-token` basi dan
 * semua mutasi admin ditolak 403 "Invalid or missing CSRF token".
 *
 * @module client-csrf
 */

/**
 * Baca CSRF token terbaru dari cookie browser.
 *
 * @param fallback - Nilai fallback jika token tidak ditemukan
 * @returns CSRF token string, atau fallback jika tidak tersedia
 */
export function getWritableCsrfToken(fallback?: string | null): string {
  if (typeof document === 'undefined') {
    return fallback || '';
  }

  const csrfCookie = document.cookie
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith('csrf_token='));

  if (csrfCookie) {
    return decodeURIComponent(csrfCookie.slice('csrf_token='.length));
  }

  return fallback || '';
}
