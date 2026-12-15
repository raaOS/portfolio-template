/**
 * Auth — Utilitas otentikasi admin (customer site_user_token + CSRF).
 *
 * Menyediakan:
 * - `hashPasswordScrypt()` — scrypt hashing helper.
 * - `validateAdminRequest()` — Validasi sesi customer admin (`site_user_token`) + CSRF pada API routes.
 *
 * @module auth
 */
import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { validateCSRFToken } from '@/lib/security';
import { cookies } from 'next/headers';
import { logAdminActivity } from '@/lib/services/auditLogger';
import { CSRF_TOKEN_COOKIE, CSRF_TOKEN_HEADER } from '@/lib/security/constants';

export function hashPasswordScrypt(password: string, salt: string): string {
  const key = crypto.scryptSync(password, salt, 64);
  return key.toString('hex');
}

/**
 * Validates both Admin Auth (`site_user_token` with admin role & matching SITE_ID)
 * and CSRF Token. Recommended for all POST/PUT/DELETE admin routes.
 *
 * @param request The incoming NextRequest
 * @param options Configuration for validation
 * @returns boolean indicating if the request is valid
 */
export const validateAdminRequest = async (
  request: NextRequest,
  options: { checkCsrf?: boolean } = {}
): Promise<boolean> => {
  // 1. Check Admin Auth via customer site_user_token
  const [{ getSiteUserSession }, { SITE_ID }] = await Promise.all([
    import('@/crud/shared/auth/guard'),
    import('@/crud/shared/config'),
  ]);
  const session = await getSiteUserSession(request);
  const isAuthenticated = Boolean(
    session && session.siteId === SITE_ID && session.role === 'admin'
  );

  if (!isAuthenticated) {
    return false;
  }

  // 2. Check CSRF (Default: true for mutations)
  const isMutation = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(request.method);
  const shouldCheckCsrf = options.checkCsrf ?? isMutation;

  if (shouldCheckCsrf) {
    const csrfHeader = request.headers.get(CSRF_TOKEN_HEADER);
    const cookieStore = await cookies();
    const csrfCookie = cookieStore.get(CSRF_TOKEN_COOKIE)?.value;

    if (!csrfHeader || !csrfCookie || !validateCSRFToken(csrfHeader, csrfCookie)) {
      return false;
    }
  }

  if (isMutation) {
    await logAdminActivity(request, `Admin ${request.method} ${request.nextUrl.pathname}`, {
      stage: 'accepted',
    }).catch((error) => {
      console.error('[Audit] Failed to log admin request:', error);
    });
  }

  return true;
};
