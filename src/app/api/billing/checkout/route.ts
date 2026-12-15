import { NextRequest, NextResponse } from 'next/server';
import { createOrder, generateSlugFromName, validateBuyerIdentity } from '@/lib/services/orderService';
import { isSlugAvailable, validateSlugFormat } from '@/lib/services/slugService';
import { bootstrapD1Schema } from '@/lib/cloudflareD1';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { checkDataRateLimit } from '@/lib/dataRateLimit';
import { getPublicBaseUrl } from '@/lib/constants';

/**
 * GET /api/billing/checkout?slug=xxx
 * Cek ketersediaan slug (masih diperlukan untuk admin/setup flow).
 */
export async function GET(request: NextRequest) {
  try {
    // SECURITY FIX (audit 2026-09-29): cek slug juga membaca D1 — beri limit
    // IP-only agar tidak bisa dijadikan pembanjiran query.
    const rateLimit = await enforceRequestRateLimit(request, 'billing_slug_check', 30, 60_000, 300_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat.', retryAfter: rateLimit.retryAfter },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');

    if (!slug) {
      return NextResponse.json({ error: 'Parameter slug wajib diisi' }, { status: 400 });
    }

    const formatResult = validateSlugFormat(slug);
    if (!formatResult.valid) {
      return NextResponse.json({ available: false, reason: formatResult.reason });
    }

    const available = await isSlugAvailable(slug);

    return NextResponse.json({
      available,
      slug: formatResult.normalizedSlug,
      reason: available ? 'Slug tersedia' : 'Slug tidak tersedia atau sudah digunakan'
    });
  } catch (error: unknown) {
    console.error('Checkout check-slug API error:', error);
    return NextResponse.json({ error: 'Gagal memeriksa ketersediaan slug' }, { status: 500 });
  }
}

/**
 * POST /api/billing/checkout
 * Buat order baru. Slug opsional — auto-generate dari nama buyer.
 */
export async function POST(request: NextRequest) {
  try {
    // Same-Origin guard untuk endpoint publik tanpa cookie CSRF (lihat checkCSRF
    // di src/middleware/csrf.ts). Diulang di handler sebagai defense-in-depth:
    // kalau middleware dilewati (mis. route di luar pipeline), request cross-origin
    // tetap ditolak sebelum createOrder jalan.
    const host = request.headers.get('host');
    const origin = request.headers.get('origin');
    if (origin && host) {
      let sameOrigin = false;
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
      if (!sameOrigin) {
        console.warn('[Security] Cross-origin billing checkout POST blocked.');
        return NextResponse.json({ error: 'Cross-origin request not allowed' }, { status: 403 });
      }
    }

    // SECURITY FIX (audit 2026-09-29): pool nominal unik hanya 999 slot yang
    // dikunci 24 jam per order — limit diperketat (5/menit, block 10 menit)
    // dan key-nya sudah IP-only sejak perbaikan rate limiter.
    const rateLimit = await enforceRequestRateLimit(request, 'billing_checkout', 5, 60_000, 600_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat.', retryAfter: rateLimit.retryAfter },
        { status: 429 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Payload JSON tidak valid' }, { status: 400 });
    }
    const {
      buyerName,
      buyerEmail,
      buyerWhatsapp,
      desiredSlug,
      templateId,
      templateIds,
      couponCode,
      termsAccepted,
    } = body ?? {};

    if (termsAccepted !== true) {
      return NextResponse.json(
        { error: 'Anda harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi.' },
        { status: 400 }
      );
    }

    const identityError = validateBuyerIdentity({ buyerName, buyerEmail, buyerWhatsapp });
    if (identityError) {
      return NextResponse.json({ error: identityError }, { status: 400 });
    }
    const safeBuyerName = (buyerName as string).trim();
    const safeBuyerEmail = (buyerEmail as string).trim();
    const safeBuyerWhatsapp = (buyerWhatsapp as string).trim();
    const safeDesiredSlug = typeof desiredSlug === 'string' ? desiredSlug.trim() : '';

    // v1.3.93: checkout boleh berisi beberapa template sekaligus. Saat
    // `templateIds` ada (array), jalur multi-template dipakai; `templateId`
    // tunggal tetap didukung untuk kompatibilitas tautan lama.
    const selectedTemplateIds = Array.isArray(templateIds)
      ? templateIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.trim() !== '')
          .map((id: string) => id.trim())
      : undefined;

    if (selectedTemplateIds && selectedTemplateIds.length === 0) {
      return NextResponse.json({ error: 'Pilih minimal satu template.' }, { status: 400 });
    }

    // Rate-limit per email — cegah spam order pakai identitas berbeda tapi inbox sama.
    // Audit 2026-10-06 (MEDIUM): mode intip (record:false) — cek blokir TANPA menghitung
    // percobaan. Kegagalan validasi form tidak lagi mengunci email 24 jam; hitungan hanya
    // dicatat setelah order berhasil dibuat (di bawah).
    const emailNormalized = safeBuyerEmail.toLowerCase();
    const emailLimitKey = `billing_checkout_email:${emailNormalized}`;
    const emailLimit = await checkDataRateLimit(emailLimitKey, 5, 3_600_000, 86_400_000, {
      record: false,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak pesanan dari email ini. Tunggu sebelum membuat pesanan baru.', retryAfter: emailLimit.retryAfter },
        { status: 429 }
      );
    }

    // Auto-generate slug dari nama buyer jika tidak disediakan
    const slug = safeDesiredSlug
      ? safeDesiredSlug.toLowerCase()
      : generateSlugFromName(safeBuyerName);

    // Skema baru v1.3.93 (kolom rincian di `orders`, tabel `order_items`,
    // `coupons`, `coupon_redemptions`) hanya dipasang oleh `cf:bootstrap` atau
    // bootstrap admin, TIDAK oleh `npm run deploy`. Bootstrap idempoten ini
    // (sekali per isolate) mencegah checkout pertama setelah upgrade gagal
    // dengan "no such column/table".
    await bootstrapD1Schema();

    const result = await createOrder(
      {
        buyerName: safeBuyerName,
        buyerEmail: safeBuyerEmail,
        buyerWhatsapp: safeBuyerWhatsapp,
        desiredSlug: slug,
        templateId: typeof templateId === 'string' && templateId.trim() ? templateId.trim() : undefined,
        templateIds: selectedTemplateIds,
        couponCode: typeof couponCode === 'string' && couponCode.trim() ? couponCode.trim() : undefined,
        termsAcceptedAt: new Date().toISOString(),
      },
      {
        TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
        TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID,
        APP_BASE_URL: getPublicBaseUrl(),
      }
    );

    if (!result.success || !result.order) {
      // Order GAGAL tidak dihitung ke rate limit email (lihat catatan record:false di atas).
      return NextResponse.json({ error: result.error || 'Gagal membuat order' }, { status: 400 });
    }

    // Hanya order BERHASIL yang menghitung: 5 order/jam per email lalu blokir 24 jam.
    await checkDataRateLimit(emailLimitKey, 5, 3_600_000, 86_400_000);

    const tokenParam = result.accessToken ? `?token=${result.accessToken}` : '';

    return NextResponse.json({
      success: true,
      order: result.order,
      accessToken: result.accessToken,
      redirectUrl: `/orders/${result.order.id}${tokenParam}`
    });
  } catch (error: unknown) {
    console.error('Checkout API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan sistem saat submit order' }, { status: 500 });
  }
}
