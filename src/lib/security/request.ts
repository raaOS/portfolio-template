import type { NextRequest } from 'next/server';
import { checkDataRateLimit } from '@/lib/dataRateLimit';
import {
  CLOUDFLARE_CONNECTING_IP_HEADER,
  UNKNOWN_IP,
  X_FORWARDED_FOR_HEADER,
  X_REAL_IP_HEADER,
} from '@/lib/security/constants';

/**
 * True bila request memang lewat edge Cloudflare (header `cf-ray` disuntik
 * edge, tidak bisa dipalsukan dari luar proxy).
 */
function isCloudflareRequest(request: Request | NextRequest): boolean {
  if (request.headers.get('cf-ray')) return true;
  // Workers menempelkan objek `cf` pada Request asli.
  return Boolean((request as { cf?: unknown }).cf);
}

/**
 * Get client IP address from request
 *
 * SECURITY: Only trust headers set by trusted proxies/CDN.
 * - cf-connecting-ip: Set by Cloudflare when proxying (trusted when using Cloudflare proxy)
 *
 * CR6 (audit 2026-12-10): `cf-connecting-ip` dulu dipercaya tanpa syarat.
 * Header itu hanya valid bila request benar-benar lewat Cloudflare; di runtime
 * Node (next start/dev yang terekspos) klien bisa memalsukannya untuk
 * merotasi rate-limit key. Sekarang hanya dipakai bila jejak edge Cloudflare
 * (`cf-ray`/objek `cf`) ada.
 *
 * Headers like x-forwarded-for and x-real-ip are client-spoofable
 * and should NOT be trusted for rate limiting decisions.
 */
export function getClientIP(request: Request | NextRequest): string {
  // Cloudflare proxy IP (trusted hanya bila memang lewat edge Cloudflare)
  if (isCloudflareRequest(request)) {
    const cfIP = request.headers.get(CLOUDFLARE_CONNECTING_IP_HEADER);
    if (cfIP) {
      return cfIP.trim();
    }
  }

  // Fallback for local/non-Cloudflare environments
  // Note: These can be spoofed, so rate limiting based on this is not fully reliable
  const forwarded = request.headers.get(X_FORWARDED_FOR_HEADER);
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  const realIP = request.headers.get(X_REAL_IP_HEADER);
  if (realIP) {
    return realIP.trim();
  }

  return UNKNOWN_IP;
}

export function getClientIdentifier(request: Request | NextRequest, scope?: string): string {
  const ip = getClientIP(request);
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const baseIdentifier = `${ip}|${userAgent}`;

  return scope ? `${scope}:${baseIdentifier}` : baseIdentifier;
}

export async function enforceRequestRateLimit(
  request: Request | NextRequest,
  scope: string,
  maxAttempts: number,
  windowMs: number,
  blockMs: number
) {
  // SECURITY FIX (audit 2026-09-29): key rate limit WAJIB IP-only.
  // Key lama `scope:ip|userAgent` bisa di-reset pelaku dengan mengganti
  // header User-Agent sehingga seluruh limit (checkout, proof upload,
  // translate AI, PIN verify, dll) tidak berarti. Rotasi UA bukan identitas.
  return checkDataRateLimit(`${scope}:${getClientIP(request)}`, maxAttempts, windowMs, blockMs);
}
