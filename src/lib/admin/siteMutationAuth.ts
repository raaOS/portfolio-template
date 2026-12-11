import type { NextRequest } from 'next/server';
import { getSiteUserSession } from '@/crud/shared/auth/guard';
import { SITE_ID } from '@/crud/shared/config';
import { validateCSRFToken } from '@/lib/security/token';
import { CSRF_TOKEN_COOKIE, CSRF_TOKEN_HEADER } from '@/lib/security/constants';

export type SiteMutationActor = { role: 'admin' };

/**
 * Validasi sesi admin untuk request mutasi konten.
 *
 * CR2 (audit 2026-12-10): dulu parameter `siteId` dan `checkCsrf` diabaikan —
 * target mutasi tidak pernah diikat ke site milik sesi dan kontrak CSRF-nya
 * bohong. Sekarang:
 * - `siteId` (target mutasi) wajib sama dengan `session.siteId` — token admin
 *   deployment ini tidak bisa dipakai untuk memutasi site lain di D1 yang sama.
 * - `checkCsrf: true` menjalankan validasi double-submit yang sama dengan
 *   middleware global (jaring pengaman bila matcher middleware berubah).
 */
export async function validateSiteMutationRequest(
  request: NextRequest,
  siteId: string,
  options: { checkCsrf?: boolean } = {}
): Promise<SiteMutationActor | null> {
  const session = await getSiteUserSession(request);
  if (!session || session.siteId !== SITE_ID || session.role !== 'admin') {
    return null;
  }

  if (siteId && siteId !== session.siteId) {
    return null;
  }

  if (options.checkCsrf) {
    const csrfToken = request.headers.get(CSRF_TOKEN_HEADER);
    const sessionCsrfToken = request.cookies.get(CSRF_TOKEN_COOKIE)?.value;
    if (!csrfToken || !sessionCsrfToken || !validateCSRFToken(csrfToken, sessionCsrfToken)) {
      return null;
    }
  }

  return { role: 'admin' };
}
