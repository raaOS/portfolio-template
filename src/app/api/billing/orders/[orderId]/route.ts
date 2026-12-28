import { NextRequest, NextResponse } from 'next/server';
import { bootstrapD1Schema, queryD1 } from '@/lib/cloudflareD1';
import { expireOrderIfStale, uploadPaymentProof, verifyOrderAccessToken } from '@/lib/services/orderService';
import { validateAdminRequest } from '@/lib/auth';
import { getPublicBaseUrl } from '@/lib/constants';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { logActivity } from '@/lib/services/auditLogger';

/**
 * Masks PII fields for public display.
 * Email: first char + *** + @domain  |  Phone: first 4 chars + ****
 */
function maskPII(order: Record<string, unknown>) {
  const email = typeof order.buyer_email === 'string' ? order.buyer_email : '';
  const whatsapp = typeof order.buyer_whatsapp === 'string' ? order.buyer_whatsapp : '';

  const atIdx = email.indexOf('@');
  const maskedEmail = atIdx > 0 ? email[0] + '***' + email.substring(atIdx) : '***';
  const maskedWhatsapp = whatsapp.length > 4 ? whatsapp.substring(0, 4) + '****' : '****';

  return {
    ...order,
    buyer_email: maskedEmail,
    buyer_whatsapp: maskedWhatsapp,
    // Never expose access_token_hash or payment_proof_url to unauthenticated callers
    access_token_hash: undefined,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    await bootstrapD1Schema();
    const { orderId } = await params;

    // L3: batasi polling/screping kunci independen dari token (brute-force mitigasi).
    const rateLimit = await enforceRequestRateLimit(request, 'billing_order_get', 30, 60_000, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat.', retryAfter: rateLimit.retryAfter },
        { status: 429 }
      );
    }

    // Require access token (query param) or admin auth (JWT cookie)
    const token = request.nextUrl.searchParams.get('token');
    const isAdmin = await validateAdminRequest(request, { checkCsrf: false });

    if (!isAdmin && !(token && await verifyOrderAccessToken(orderId, token))) {
      return NextResponse.json({ error: 'Token akses tidak valid' }, { status: 401 });
    }

    // H2: pastikan status sudah akurat sebelum dikirim ke pembeli (murah, by-id).
    await expireOrderIfStale(orderId);

    const rows = await queryD1(
      'SELECT id, desired_slug, buyer_name, buyer_email, buyer_whatsapp, amount, subtotal, discount_total, coupon_code, payment_method, payment_proof_url, qris_detected_at, is_test, cancel_reason, refund_required, refunded_at, terms_accepted_at, status, site_url, provisioned_at, expires_at, updated_at, created_at FROM orders WHERE id = ?',
      [orderId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Order tidak ditemukan' }, { status: 404 });
    }

    // Admin gets full data; buyer gets masked PII
    const order = isAdmin ? rows[0] : maskPII(rows[0] as Record<string, unknown>);

    // Rincian multi-template (v1.3.93). Baris kosong untuk order lama yang
    // dibuat sebelum fitur ini ada — UI memakai `amount` sebagai fallback.
    let items: Array<Record<string, unknown>> = [];
    try {
      const itemRows = await queryD1<Record<string, unknown>>(
        `SELECT template_id, template_name, list_price, discount_amount, final_price
           FROM order_items
          WHERE order_id = ?
          ORDER BY created_at ASC`,
        [orderId]
      );
      items = itemRows || [];
    } catch (err) {
      console.error('[billing/orders GET] Gagal membaca order_items:', err);
    }

    return NextResponse.json({ success: true, order, items });
  } catch (error: unknown) {
    console.error('Fetch order API error:', error);
    return NextResponse.json({ error: 'Gagal mengambil data order' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await params;

    const rateLimit = await enforceRequestRateLimit(request, 'billing_proof_upload', 5, 60_000, 300_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat.', retryAfter: rateLimit.retryAfter },
        { status: 429 }
      );
    }

    let body: { proofUrl?: unknown; token?: unknown; termsAccepted?: unknown };
    try {
      body = (await request.json()) as { proofUrl?: unknown; token?: unknown; termsAccepted?: unknown };
    } catch {
      return NextResponse.json({ error: 'Payload JSON tidak valid' }, { status: 400 });
    }
    const { proofUrl, token, termsAccepted } = body ?? {};

    // Require access token in body or admin auth
    const isAdmin = await validateAdminRequest(request, { checkCsrf: false });
    if (!isAdmin && !(typeof token === 'string' && token && await verifyOrderAccessToken(orderId, token))) {
      return NextResponse.json({ error: 'Token akses tidak valid' }, { status: 401 });
    }

    if (!proofUrl || typeof proofUrl !== 'string') {
      return NextResponse.json({ error: 'URL bukti transfer wajib diisi' }, { status: 400 });
    }

    await bootstrapD1Schema();
    await expireOrderIfStale(orderId);

    const termsAcceptedAt = termsAccepted === true ? new Date().toISOString() : null;

    const result = await uploadPaymentProof(
      orderId,
      proofUrl,
      {
        TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
        TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID,
        APP_BASE_URL: getPublicBaseUrl(),
      },
      {
        termsAcceptedAt,
        requireTermsAccepted: !isAdmin,
      }
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Gagal memproses bukti bayar' }, { status: 400 });
    }

    await logActivity('billing.proof_upload', {
      category: 'billing',
      orderId,
      actor: isAdmin ? 'admin' : 'buyer',
    });

    return NextResponse.json({
      success: true,
      message: 'Bukti pembayaran berhasil diunggah dan sedang dalam verifikasi admin.'
    });
  } catch (error: unknown) {
    console.error('Upload proof API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan saat mengunggah bukti bayar' }, { status: 500 });
  }
}
