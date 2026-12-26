import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { bootstrapD1Schema } from '@/lib/cloudflareD1';
import { requireOwnerMode } from '@/lib/ownerMode';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { detectQrisPayment } from '@/lib/services/qrisDetectService';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * POST /api/billing/qris-detect
 * Dipanggil aplikasi Android pembaca notifikasi Shopee Partner.
 * Auth: header x-qris-detect-secret. Tidak memakai cookie CSRF.
 * Tidak mengaktifkan order.
 */
export async function POST(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    const rateLimit = await enforceRequestRateLimit(request, 'billing_qris_detect', 30, 60_000, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan.', retryAfter: rateLimit.retryAfter },
        { status: 429 }
      );
    }

    const secret = process.env.QRIS_DETECT_SECRET?.trim() || '';
    if (!secret) {
      return NextResponse.json({ error: 'Deteksi QRIS belum dikonfigurasi.' }, { status: 503 });
    }

    const provided = request.headers.get('x-qris-detect-secret') || '';
    if (!provided || !safeEqual(provided, secret)) {
      return NextResponse.json({ error: 'Secret tidak valid.' }, { status: 401 });
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
    }

    const packageName = typeof body.packageName === 'string' ? body.packageName.trim() : '';
    const title = typeof body.title === 'string' ? body.title.slice(0, 200) : '';
    const text = typeof body.text === 'string' ? body.text.slice(0, 500) : '';
    const postedAt = typeof body.postedAt === 'string' ? body.postedAt.trim() : '';

    if (!packageName || !postedAt || (!title && !text)) {
      return NextResponse.json({ error: 'Payload deteksi tidak lengkap.' }, { status: 400 });
    }

    await bootstrapD1Schema();
    const outcome = await detectQrisPayment({ packageName, title, text, postedAt });

    return NextResponse.json({
      success: outcome.result === 'matched' || outcome.result === 'duplicate',
      ...outcome,
    });
  } catch (error: unknown) {
    console.error('[POST /api/billing/qris-detect]', error);
    return NextResponse.json({ error: 'Gagal memproses deteksi QRIS.' }, { status: 500 });
  }
}
