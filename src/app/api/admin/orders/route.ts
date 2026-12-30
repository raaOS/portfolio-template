import { NextRequest, NextResponse } from 'next/server';
import { validateAdminRequest } from '@/lib/auth';
import { requireOwnerMode } from '@/lib/ownerMode';
import { getPublicBaseUrl } from '@/lib/constants';
import { bootstrapD1Schema } from '@/lib/cloudflareD1';
import {
  activateOrder,
  cancelOrder,
  createOrder,
  createQrisTestOrder,
  generateSlugFromName,
  getAdminOrders,
  reopenOrder,
  sweepExpiredOrders,
  validateBuyerIdentity,
} from '@/lib/services/orderService';

export async function GET(request: NextRequest) {
  try {
    // Owner Mode: data bisnis owner (order pembelian site). Guard sebelum
    // auth supaya site klien mendapat 404 — route ini seolah tidak ada di
    // sana (lihat src/lib/ownerMode.ts).
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    await bootstrapD1Schema();

    // validateAdminRequest (bukan checkAdminAuth polos) — mengenali sesi
    // customer site_user_token; checkAdminAuth hanya tahu cookie legacy
    // admin_token → 401. GET tanpa CSRF, pola route admin lain (2026-10-08).
    if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // H2: refresh status kadaluwarsa saat admin membuka panel (guarded 10 menit).
    await sweepExpiredOrders();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const status = searchParams.get('status') || undefined;
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 50));

    const result = await getAdminOrders({ search, status }, { page, limit });

    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    console.error('[GET /api/admin/orders] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat daftar pesanan.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Owner Mode: sama dengan GET — aksi aktivasi/batal adalah operasi
    // bisnis owner atas pembelian site, bukan milik klien.
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    await bootstrapD1Schema();

    // Audit HIGH: auth + CSRF (double-submit) + jejak audit dalam satu helper —
    // sebelumnya hanya checkAdminAuth (tanpa lapisan CSRF di handler).
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ success: false, error: 'Payload JSON tidak valid' }, { status: 400 });
    }
    const { orderId, action, cancelReason, allowExpired, proofUrl } = body ?? {};

    // Alur B (chat-first): seller membuat order dari panel setelah deal di
    // WhatsApp, lalu menyalin link checkout ke pembeli. Jalur admin ini sengaja
    // TIDAK lewat rate-limit publik `billing_checkout` (5/menit per IP) karena
    // pemanggilnya owner sendiri — anti-spam publik tidak relevan di sini.
    if (action === 'create_test') {
      const rawAmount = body.amount;
      const parsedAmount =
        typeof rawAmount === 'number'
          ? rawAmount
          : typeof rawAmount === 'string' && /^-?\d+$/.test(rawAmount.trim())
            ? Number(rawAmount.trim())
            : Number.NaN;

      const result = await createQrisTestOrder(parsedAmount);
      if (!result.success || !result.order) {
        return NextResponse.json(
          { success: false, error: result.error || 'Gagal membuat order tes' },
          { status: 400 }
        );
      }

      const checkoutUrl = result.accessToken
        ? `${getPublicBaseUrl()}/orders/${result.order.id}?token=${result.accessToken}`
        : '';

      return NextResponse.json({
        success: true,
        message: `Order tes ${result.order.id} dibuat. Bayar tepat ${result.order.amount}, cek deteksi, lalu batalkan. Jangan aktifkan.`,
        order: result.order,
        checkoutUrl,
      });
    }

    if (action === 'create') {
      const { buyerName, buyerEmail, buyerWhatsapp, desiredSlug, templateId, templateIds, couponCode } = body;

      const identityError = validateBuyerIdentity({ buyerName, buyerEmail, buyerWhatsapp });
      if (identityError) {
        return NextResponse.json({ success: false, error: identityError }, { status: 400 });
      }
      const safeBuyerName = (buyerName as string).trim();
      const safeBuyerEmail = (buyerEmail as string).trim();
      const safeBuyerWhatsapp = (buyerWhatsapp as string).trim();
      const safeDesiredSlug = typeof desiredSlug === 'string' ? desiredSlug.trim() : '';

      // Slug opsional — auto-generate dari nama pembeli (sama dengan checkout publik).
      const slug = safeDesiredSlug
        ? safeDesiredSlug.toLowerCase()
        : generateSlugFromName(safeBuyerName);

      const result = await createOrder(
        {
          buyerName: safeBuyerName,
          buyerEmail: safeBuyerEmail,
          buyerWhatsapp: safeBuyerWhatsapp,
          desiredSlug: slug,
          templateId: typeof templateId === 'string' && templateId.trim() ? templateId.trim() : undefined,
          templateIds: Array.isArray(templateIds)
            ? templateIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim() !== '')
            : undefined,
          couponCode: typeof couponCode === 'string' && couponCode.trim() ? couponCode.trim() : undefined,
        },
        {
          TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
          TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID,
          APP_BASE_URL: getPublicBaseUrl(),
        }
      );

      if (!result.success || !result.order) {
        return NextResponse.json({ success: false, error: result.error || 'Gagal membuat order' }, { status: 400 });
      }

      // Link checkout hanya bisa ditampilkan SEKARANG: `access_token_hash`
      // disimpan di D1, token mentahnya tidak pernah bisa dibaca lagi. Panel
      // wajib menyalin/mengirimkannya ke pembeli sebelum dialog ditutup.
      const checkoutUrl = result.accessToken
        ? `${getPublicBaseUrl()}/orders/${result.order.id}?token=${result.accessToken}`
        : '';

      return NextResponse.json({
        success: true,
        message: `Order ${result.order.id} dibuat. Salin link checkout ke pembeli.`,
        order: result.order,
        checkoutUrl,
      });
    }

    if (typeof orderId !== 'string' || !orderId.trim() || typeof action !== 'string' || !action.trim()) {
      return NextResponse.json(
        { success: false, error: 'Parameter orderId dan action wajib diisi' },
        { status: 400 }
      );
    }

    if (action === 'activate') {
      const result = await activateOrder(orderId, {
        // Jalur late-activation: order expired yang sudah dibayar dan diverifikasi
        // mutasinya secara manual oleh admin. proofUrl opsional (link screenshot WA).
        allowExpired: Boolean(allowExpired),
        proofUrl: typeof proofUrl === 'string' && proofUrl.trim() ? proofUrl.trim() : undefined,
      });
      if (!result.success) {
        return NextResponse.json({ success: false, error: result.message }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: result.message, siteId: result.siteId });
    }

    if (action === 'cancel') {
      const result = await cancelOrder(
        orderId,
        typeof cancelReason === 'string' ? cancelReason : undefined
      );
      if (!result.success) {
        return NextResponse.json({ success: false, error: result.message }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: result.message, order: result.order });
    }

    if (action === 'reopen') {
      const result = await reopenOrder(orderId);
      if (!result.success) {
        return NextResponse.json({ success: false, error: result.message }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: result.message, order: result.order });
    }

    return NextResponse.json({ success: false, error: 'Action tidak valid' }, { status: 400 });
  } catch (error: unknown) {
    console.error('[POST /api/admin/orders] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memproses permintaan pesanan.' },
      { status: 500 }
    );
  }
}
