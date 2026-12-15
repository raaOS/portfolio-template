import { NextRequest, NextResponse } from 'next/server';
import { validateAdminRequest } from '@/lib/auth';
import { getClientIP } from '@/lib/security/request';
import { analyticsService, isSupportedAnalyticsEvent } from '@/lib/services/analyticsService';
import { SITE_ID } from '@/crud/shared/config';
import { z } from 'zod';

const ANALYTICS_WINDOW_MS = 60_000;
const ANALYTICS_MAX_REQUESTS = 30;
const MAX_TRACKED_IPS = 1000;
const MAX_ANALYTICS_BODY_BYTES = 4096;
const analyticsRateMap = new Map<string, { count: number; resetAt: number }>();

function extractRequestHost(request: NextRequest): string {
  const hostHeader = request.headers.get('host')?.trim();
  if (hostHeader) return hostHeader.toLowerCase();
  try {
    return new URL(request.url).host.toLowerCase();
  } catch {
    return '';
  }
}

function isAllowedSourceHeader(headerValue: string | null, expectedHost: string): boolean {
  if (!headerValue) return true;
  if (!expectedHost) return false;
  try {
    return new URL(headerValue).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

export function _resetAnalyticsRateLimitForTests() {
  analyticsRateMap.clear();
}

function checkAnalyticsMemoryRateLimit(ip: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  if (analyticsRateMap.size > MAX_TRACKED_IPS) {
    for (const [k, entry] of analyticsRateMap) {
      if (now >= entry.resetAt) analyticsRateMap.delete(k);
    }
  }
  const existing = analyticsRateMap.get(ip);
  if (!existing || now >= existing.resetAt) {
    analyticsRateMap.set(ip, { count: 1, resetAt: now + ANALYTICS_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }
  if (existing.count >= ANALYTICS_MAX_REQUESTS) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfter };
  }
  existing.count += 1;
  return { allowed: true, retryAfter: 0 };
}

const analyticsPostSchema = z.object({
  event: z.string().min(1).max(100),
  details: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const expectedHost = extractRequestHost(request);
    if (
      !isAllowedSourceHeader(request.headers.get('origin'), expectedHost) ||
      !isAllowedSourceHeader(request.headers.get('referer'), expectedHost)
    ) {
      return NextResponse.json(
        { success: false, error: 'Cross-origin request not allowed' },
        { status: 403 }
      );
    }

    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader !== null) {
      const contentLength = Number(contentLengthHeader);
      if (!Number.isFinite(contentLength) || contentLength < 0) {
        return NextResponse.json(
          { success: false, error: 'Invalid Content-Length' },
          { status: 400 }
        );
      }
      if (contentLength > MAX_ANALYTICS_BODY_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Payload too large' },
          { status: 413 }
        );
      }
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid analytics payload' },
        { status: 400 }
      );
    }
    if (new TextEncoder().encode(rawBody).byteLength > MAX_ANALYTICS_BODY_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Payload too large' },
        { status: 413 }
      );
    }

    const rateLimit = checkAnalyticsMemoryRateLimit(getClientIP(request));
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfter) } }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid analytics payload' },
        { status: 400 }
      );
    }
    const validation = analyticsPostSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid analytics payload' },
        { status: 400 }
      );
    }

    const { event, details } = validation.data;

    // Daftar event ditutup di service — baris baru = 1 write D1, jadi path /
    // nama event bebas dari pihak luar tidak boleh membuat row tanpa batas.
    if (!isSupportedAnalyticsEvent(event)) {
      return NextResponse.json({ success: false, error: 'Unsupported analytics event' }, { status: 400 });
    }

    const path = typeof details?.path === 'string' ? details.path : undefined;

    await analyticsService.recordHit(SITE_ID, event, path);

    return NextResponse.json({ success: true });
  } catch (err) {
    // Jangan telan error: 500 tanpa log membuat tracking gagal diam-diam
    // dan angka analitik diam-diam nol tanpa sebab yang bisa ditemukan.
    console.error('[api/analytics] POST failed:', err);
    return NextResponse.json({ success: false, error: 'Failed to log event' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  // Only admins can read analytics
  if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const summary = await analyticsService.getSummary(SITE_ID);
  return NextResponse.json({ summary });
}
