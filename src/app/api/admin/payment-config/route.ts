import { NextRequest, NextResponse } from 'next/server';
import { validateAdminRequest } from '@/lib/auth';
import { requireOwnerMode } from '@/lib/ownerMode';
import {
  getPaymentConfig,
  updatePaymentConfig,
  type PaymentConfig,
} from '@/lib/services/paymentConfigService';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/payment-config
 * Membaca konfigurasi pembayaran platform (owner-mode only).
 */
export async function GET(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const config = await getPaymentConfig();
    return NextResponse.json({ success: true, config });
  } catch (error: unknown) {
    console.error('GET /api/admin/payment-config error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat konfigurasi pembayaran' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/payment-config
 * Memperbarui konfigurasi pembayaran platform (owner-mode only + CSRF).
 */
export async function PUT(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as Partial<PaymentConfig> | null;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Payload konfigurasi tidak valid' }, { status: 400 });
    }

    const result = await updatePaymentConfig(body);
    if (!result.success || !result.config) {
      return NextResponse.json(
        { error: result.error || 'Gagal menyimpan konfigurasi pembayaran' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      config: result.config,
      message: 'Konfigurasi pembayaran berhasil disimpan',
    });
  } catch (error: unknown) {
    console.error('PUT /api/admin/payment-config error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan konfigurasi pembayaran' },
      { status: 500 }
    );
  }
}
