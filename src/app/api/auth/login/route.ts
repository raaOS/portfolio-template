/**
 * Customer Auth — Login API
 * POST /api/auth/login
 * Authenticates admin with email + password, sets JWT cookie.
 */
import { NextRequest, NextResponse } from 'next/server';
import { SITE_ID } from '@/crud/shared/config';
import { authenticateUser, createLoginResponse } from '@/crud/shared/auth/login';
import { checkDataRateLimit, resetDataRateLimit } from '@/lib/dataRateLimit';
import { getClientIP } from '@/lib/security/request';
import { logOperationalEvent } from '@/lib/observability/operationalLog';

export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS_PER_WINDOW = 3;
const RATE_LIMIT_WINDOW = 5 * 60 * 1000;
const BLOCK_DURATION = 30 * 60 * 1000;

export async function POST(request: NextRequest) {
  try {
    // Rate-limit berbasis IP: sama kuatnya dengan guard brute-force
    // di /api/admin/login. Key tidak memakai User-Agent agar rotasi
    // UA tidak bisa me-reset counter.
    const rateLimitIp = getClientIP(request);
    const rateLimitKey = `login_${rateLimitIp}`;
    const rateLimit = await checkDataRateLimit(
      rateLimitKey,
      MAX_ATTEMPTS_PER_WINDOW,
      RATE_LIMIT_WINDOW,
      BLOCK_DURATION
    );

    if (!rateLimit.allowed) {
      logOperationalEvent({
        event: 'admin.login',
        level: 'warn',
        status: 'blocked',
        request,
        siteId: SITE_ID,
        message: 'Admin login blocked by rate limit',
      });
      // 429 bisa berarti "diblokir 30 menit" ATAU "transaksi pencatatan
      // gagal menulis ke D1 (retryAfter 60 detik)" — keduanya jangan tampil
      // dengan pesan identik; sampaikan lamanya penantian.
      const retryAfterSeconds = rateLimit.retryAfter ?? 60;
      const retryMinutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login. Coba lagi dalam ±${retryMinutes} menit.`,
          retryAfter: retryAfterSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(retryAfterSeconds) },
        }
      );
    }

    const body = await request.json();
    const { email, password } = body;

    const result = await authenticateUser(SITE_ID, { email, password });

    if (!result.success) {
      logOperationalEvent({
        event: 'admin.login',
        level: 'warn',
        status: 'failure',
        request,
        siteId: SITE_ID,
        message: 'Admin login failed: invalid credentials',
      });
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    // Login SUKSES: kembalikan saldo percobaan. Guard brute-force hanya
    // boleh menghitung kegagalan — tanpa reset ini, alur normal pemilik
    // (login -> ganti password -> uji login baru) mengunci dirinya sendiri
    // 30 menit (insiden 2026-10-16; lihat CHANGELOG 1.3.44).
    // Best-effort: kegagalan reset tidak boleh menggagalkan login sah.
    try {
      await resetDataRateLimit(rateLimitKey);
    } catch (error) {
      console.error('[Auth] Reset rate limit login gagal (diabaikan):', error);
    }

    logOperationalEvent({
      event: 'admin.login',
      level: 'info',
      status: 'success',
      request,
      siteId: SITE_ID,
      message: 'Admin login succeeded',
    });

    return createLoginResponse(result.token!);
  } catch (error) {
    // Tanpa baris ini, kegagalan login tidak meninggalkan jejak apa pun di
    // log worker — penyebabnya harus dilacak manual lewat reproduksi.
    console.error('[Auth] /api/auth/login gagal:', error);
    logOperationalEvent({
      event: 'admin.login',
      level: 'error',
      status: 'failure',
      request,
      siteId: SITE_ID,
      message: 'Admin login threw unexpected error',
    });
    return NextResponse.json(
      { error: 'Layanan login sedang bermasalah. Coba lagi beberapa saat.' },
      { status: 500 }
    );
  }
}
