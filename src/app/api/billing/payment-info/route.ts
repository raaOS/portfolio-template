import { NextResponse } from 'next/server';
import { getPublicPaymentInfo } from '@/lib/services/paymentConfigService';
import { getBasePrice, getBundleTiers } from '@/lib/services/pricingConfigService';

/**
 * GET /api/billing/payment-info
 * Endpoint publik untuk membaca info pembayaran (QRIS, bank, jam operasional),
 * harga dasar template (PK4), dan aturan tier bundel — dipakai halaman checkout
 * sebagai satu fetch saja (hemat request Worker).
 */
export async function GET() {
  try {
    const [info, basePrice, bundleTiers] = await Promise.all([
      getPublicPaymentInfo(),
      getBasePrice(),
      getBundleTiers(),
    ]);
    return NextResponse.json({ success: true, basePrice, bundleTiers, ...info });
  } catch (error: unknown) {
    console.error('GET /api/billing/payment-info error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat info pembayaran' },
      { status: 500 }
    );
  }
}
