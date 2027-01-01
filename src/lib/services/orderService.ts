import crypto from 'crypto';
import { queryD1 } from '@/lib/cloudflareD1';
import { cleanEnvVar } from '@/lib/utils/env';
import {
  DEFAULT_ORDER_EMAIL,
  DEFAULT_SUPPORT_EMAIL,
  getPublicBaseUrl,
} from '@/lib/constants';
import { isSlugAvailable } from './slugService';
import { getPaymentConfig, type PaymentConfig } from './paymentConfigService';
import { logActivity } from '@/lib/services/auditLogger';
import { deleteFromR2, isR2StorageConfigured, listR2ObjectKeys } from '@/lib/r2Storage';
import { extractStoragePath } from '@/lib/urlResolver';
import { getBasePrice, getBundleTiers } from '@/lib/services/pricingConfigService';
import { getTemplate, TEMPLATES } from '@/lib/templates/registry';
import { buildWhatsAppLink } from '@/utils/whatsappLink';
import { orderNeedsRefundHold } from '@/lib/billing/orderProofName';
import {
  PUBLIC_COUPON_ERROR,
  evaluateCoupon,
  getCouponByCode,
  releaseCouponRedemption,
  reserveCouponRedemption,
} from './couponService';
import { computeQuote, type QuoteResult } from './checkoutPricing';
import { notifyBuyer } from './buyerNotificationService';
import {
  PENDING_PAYMENT_EXPIRY_HOURS,
  UNIQUE_POOL_RELEASE_AGE_HOURS,
} from '@/lib/billing/pendingPaymentExpiry';

export interface OrderItemRecord {
  id: string;
  order_id: string;
  template_id: string;
  template_name: string | null;
  list_price: number;
  discount_amount: number;
  final_price: number;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  site_id?: string | null;
  template_id?: string | null;
  desired_slug: string;
  buyer_name: string;
  buyer_email: string;
  buyer_whatsapp: string;
  amount: number;
  /** Subtotal sebelum diskon (v1.3.93). */
  subtotal?: number;
  /** Diskon bundel ATAU kupon — tidak pernah ditumpuk. */
  discount_total?: number;
  coupon_code?: string | null;
  payment_method: string;
  payment_proof_url?: string | null;
  qris_detected_at?: string | null;
  /** 1 = order tes deteksi QRIS. Tidak boleh diaktifkan. */
  is_test?: number | null;
  cancel_reason?: string | null;
  refund_required?: number | null;
  refund_proof_url?: string | null;
  refunded_at?: string | null;
  terms_accepted_at?: string | null;
  status: 'pending_payment' | 'waiting_verification' | 'activating' | 'activated' | 'failed' | 'expired' | 'canceled';
  /** URL asli hasil deploy (diisi portal; `activated` tanpa ini = belum online). */
  site_url?: string | null;
  /** Waktu deploy sukses pertama (diisi portal onboarding). */
  provisioned_at?: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  /** Rincian multi-template dari order_items (opsional pada list admin). */
  items?: Array<{
    template_id: string;
    template_name: string | null;
    list_price: number;
    discount_amount: number;
    final_price: number;
  }>;
}

export interface CreateOrderInput {
  buyerName: string;
  buyerEmail: string;
  buyerWhatsapp: string;
  desiredSlug: string;
  /** Jalur lama: satu template. */
  templateId?: string;
  /** Jalur baru (v1.3.93): satu atau lebih template dalam satu order. */
  templateIds?: string[];
  couponCode?: string;
  amount?: number;
  termsAcceptedAt?: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateOrderId(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  // 3 bytes (6 hex chars) = 16.777.216 kombinasi/hari. Dengan ~1000 order/hari
  // peluang tabrakan birthday paradox ≈ 0.03%. Ditambah retry di createOrder.
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${dateStr}-${randomSuffix}`;
}

function generateAccessToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function hashAccessToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const ACTIVE_PAYMENT_STATUSES = ['pending_payment', 'waiting_verification', 'activating'] as const;
const DEFAULT_UNIQUE_AMOUNT_MAX_OFFSET = 999;
// Masa tunggu pesanan belum dibayar: 12 jam (keputusan owner 2026-12-31).
// Cukup untuk transfer malam/pagi, tetap menahan fake order agar tidak
// mengunci slug, kode unik QRIS, atau kuota kupon seharian. Saat kolam kode
// unik penuh, sapuan darurat membebaskan pesanan pending tua (> 6 jam).

// ---------------------------------------------------------------------------
// Expiry Window & Sweeper
// ---------------------------------------------------------------------------
const SWEEP_GUARD_KEY = 'billing_expire_sweep_at';
const SWEEP_GUARD_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Sapuan expiry umum. `pendingCutoffIso` (opsional) hanya menggeser ambang
 * expires_at untuk pesanan `pending_payment` — dipakai sapuan DARURAT saat
 * kolam kode unik penuh (bebaskan slot pesanan tua tanpa menyentuh perilaku
 * sapuan aktivasi macet & batal-7-hari yang tetap memakai `nowIso`).
 */
async function expireStalePendingOrders(nowIso: string, pendingCutoffIso?: string): Promise<void> {
  const pendingCutoff = pendingCutoffIso ?? nowIso;
  // Recovery lock activation yang macet: jika aktivasi berlangsung > 10 menit,
  // besar kemungkinan Worker crash saat memproses. Kembalikan ke waiting_verification
  // agar admin bisa klik ulang tombol Aktivasi (idempoten, tanpa row nyangkut).
  await queryD1(
    `UPDATE orders
     SET status = 'waiting_verification', updated_at = ?
     WHERE status = 'activating'
       AND datetime(updated_at) <= datetime(?, '-10 minutes')`,
    [nowIso, nowIso]
  );

  const baseUrl = getPublicBaseUrl();
  const checkoutUrl = `${baseUrl}/checkout`;

  // Stale waiting_verification (bukti diunggah tapi tak pernah selesai diverifikasi /
  // bukti palsu dan admin lupa cancel): dibatalkan otomatis setelah 7 hari agar
  // reservasi slug & nominal unik tidak terkunci selamanya (index unik partial
  // hanya melindungi pending/waiting/activating, bukan canceled).
  // RETURNING ikut mengambil data pembeli (sekali jalan) agar file bukti di R2
  // dibersihkan dan pembatalan otomatis dikabarkan ke pembeli + admin
  // (audit business flow 2026-10-06: tanpa notifikasi, pembeli yang sudah
  // membayar kehilangan pesanan tanpa kabar dan admin tak punya jalan keluar).
  const staleCanceled = await queryD1<{
    id: string;
    buyer_name: string;
    buyer_email: string;
    desired_slug: string;
  }>(
    `UPDATE orders
     SET status = 'canceled',
         cancel_reason = ?,
         refund_required = 1,
         qris_detected_at = NULL,
         updated_at = ?
     WHERE status = 'waiting_verification'
       AND datetime(updated_at) <= datetime(?, '-7 days')
     RETURNING id, buyer_name, buyer_email, desired_slug`,
    ['Dibatalkan otomatis: bukti pembayaran tidak selesai diverifikasi dalam 7 hari.', nowIso, nowIso]
  );

  // Bukti bayar ditahan: order waiting_verification sudah punya jejak bayar.
  for (const row of staleCanceled || []) {
    if (!row?.id) continue;
    await releaseCouponRedemption(row.id).catch((err) =>
      console.error(`[expireStalePendingOrders] Gagal lepas kupon order ${row.id}:`, err)
    );
    sendOrderCanceledEmail({
      to: row.buyer_email,
      orderId: row.id,
      buyerName: row.buyer_name,
      desiredSlug: row.desired_slug,
      checkoutUrl,
      refundPending: true,
    }).catch((err) => console.error(`[expireStalePendingOrders] Canceled email failed for ${row.id}:`, err));
    notifyAutoCanceledOrder(row).catch((err) =>
      console.error(`[expireStalePendingOrders] Telegram notice failed for ${row.id}:`, err)
    );
  }

  const staleOrders = await queryD1<{
    id: string;
    buyer_name: string;
    buyer_email: string;
    desired_slug: string;
  }>(
    `SELECT id, buyer_name, buyer_email, desired_slug
     FROM orders
     WHERE status = 'pending_payment'
       AND datetime(expires_at) <= datetime(?)`,
    [pendingCutoff]
  );

  const pendingStale = staleOrders || [];
  if (pendingStale.length === 0) return;

  await queryD1(
    `UPDATE orders
     SET status = 'expired', updated_at = ?
     WHERE status = 'pending_payment'
       AND datetime(expires_at) <= datetime(?)`,
    [nowIso, pendingCutoff]
  );

  // FIX #39: Dedupe notifikasi expired berdasarkan email buyer agar tidak
  // spam jika buyer memiliki banyak order pending yang expired bersamaan.
  const notifiedEmails = new Set<string>();
  for (const order of pendingStale) {
    // Reservasi kupon order yang kedaluwarsa dilepas agar kuota tidak habis
    // karena checkout yang tidak pernah dibayar (v1.3.93).
    await releaseCouponRedemption(order.id).catch((err) =>
      console.error(`[expireStaleOrders] Gagal lepas kupon order ${order.id}:`, err)
    );
    const email = order.buyer_email.toLowerCase();
    if (notifiedEmails.has(email)) continue;
    notifiedEmails.add(email);
    sendOrderExpiredEmail({
      to: order.buyer_email,
      orderId: order.id,
      buyerName: order.buyer_name,
      desiredSlug: order.desired_slug,
      checkoutUrl,
      earlyPoolRelease: Boolean(pendingCutoffIso),
    }).catch((err) => console.error(`[expireStaleOrders] Email failed for ${order.id}:`, err));
  }
}

/**
 * Targeted per-order expiry — dipanggil dari read path halaman order pembeli
 * (murah: 1-2 UPDATE by id) supaya status order selalu akurat saat dibuka,
 * tanpa harus menunggu sweeper global.
 */
export async function expireOrderIfStale(orderId: string): Promise<void> {
  const nowIso = new Date().toISOString();

  const expiredRows = await queryD1<{
    id: string;
    buyer_name: string;
    buyer_email: string;
    desired_slug: string;
  }>(
    `UPDATE orders
     SET status = 'expired', updated_at = ?
     WHERE id = ?
       AND status = 'pending_payment'
       AND datetime(expires_at) <= datetime(?)
     RETURNING id, buyer_name, buyer_email, desired_slug`,
    [nowIso, orderId, nowIso]
  );

  if (expiredRows.length > 0) {
    const order = expiredRows[0];
    await releaseCouponRedemption(order.id).catch((err) =>
      console.error(`[expireOrderIfStale] Gagal lepas kupon order ${order.id}:`, err)
    );
    const baseUrl = getPublicBaseUrl();
    const checkoutUrl = `${baseUrl}/checkout`;
    sendOrderExpiredEmail({
      to: order.buyer_email,
      orderId: order.id,
      buyerName: order.buyer_name,
      desiredSlug: order.desired_slug,
      checkoutUrl,
    }).catch((err) => console.error(`[expireOrderIfStale] Email failed for ${order.id}:`, err));
  }

  // Aktivasi yang nyangkut > 10 menit → kembali ke waiting_verification supaya
  // pembeli tidak menggantung di "Mengaktifkan..." selamanya.
  await queryD1(
    `UPDATE orders
     SET status = 'waiting_verification', updated_at = ?
     WHERE id = ?
       AND status = 'activating'
       AND datetime(updated_at) <= datetime(?, '-10 minutes')`,
    [nowIso, orderId, nowIso]
  );
}

/**
 * Global guarded sweeper — dipanggil dari read path admin (dan dapat
 * dijadwalkan via cron). Guard 10 menit menjaga kuota D1/Cloudflare tetap
 * hemat saat lalu lintas tinggi.
 */
export async function sweepExpiredOrders(): Promise<void> {
  const now = new Date();
  const nowTs = now.getTime();

  try {
    const guardRows = await queryD1<{ value: string }>(
      'SELECT value FROM platform_settings WHERE key = ?',
      [SWEEP_GUARD_KEY]
    );
    const lastSweep = Number(guardRows?.[0]?.value || 0);
    if (Number.isFinite(lastSweep) && lastSweep > 0 && nowTs - lastSweep < SWEEP_GUARD_INTERVAL_MS) {
      return;
    }
  } catch {
    // Guard gagal dibaca → tetap cluster (tidak memblokir maintenance).
  }

  try {
    await expireStalePendingOrders(now.toISOString());
    await queryD1(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key)
       DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [SWEEP_GUARD_KEY, String(nowTs), now.toISOString()]
    );
  } catch (err) {
    console.error('[sweepExpiredOrders] Failed:', err);
  }
}

function isUniqueConstraintError(error: unknown, field: 'desired_slug' | 'amount' | 'id') {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('UNIQUE constraint failed') && message.includes(field);
}

export function escapeTelegramHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateSlugFromName(buyerName: string, maxLength = 30): string {
  const cleaned = buyerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
  if (!cleaned) return 'portfolio';
  return cleaned.length < 3 ? `${cleaned}-site`.slice(0, maxLength) : cleaned;
}

const EMAIL_PATTERN = /^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]{2,}$/;
const WHATSAPP_CHARS_PATTERN = /^[0-9+\-\s().]+$/;

/** Validasi tipe & panjang identitas pembeli di route checkout & admin orders. */
export function validateBuyerIdentity(input: {
  buyerName?: unknown;
  buyerEmail?: unknown;
  buyerWhatsapp?: unknown;
}): string | null {
  if (
    typeof input.buyerName !== 'string' ||
    typeof input.buyerEmail !== 'string' ||
    typeof input.buyerWhatsapp !== 'string'
  ) {
    return 'Data pembeli harus berupa teks yang valid.';
  }
  const name = input.buyerName.trim();
  const email = input.buyerEmail.trim();
  const rawWhatsapp = input.buyerWhatsapp.trim();
  const digits = rawWhatsapp.replace(/\D/g, '');
  if (!name || !email || !rawWhatsapp) {
    return 'Nama, email, dan nomor WhatsApp wajib diisi.';
  }
  if (name.length > 100) {
    return 'Nama pembeli maksimal 100 karakter.';
  }
  if (email.length > 254 || email.includes('..') || !EMAIL_PATTERN.test(email)) {
    return 'Format alamat email tidak valid.';
  }
  if (rawWhatsapp.length > 32 || !WHATSAPP_CHARS_PATTERN.test(rawWhatsapp)) {
    return 'Nomor WhatsApp hanya boleh berisi angka dan simbol telepon standar.';
  }
  if (digits.length < 8 || digits.length > 20) {
    return 'Nomor WhatsApp harus berisi 8–20 digit angka.';
  }
  return null;
}

function formatTemplateName(templateId?: string | null): string {
  if (!templateId) return 'macOS Desktop';
  return getTemplate(templateId)?.name || templateId;
}

/** Buang duplikat & ID kosong, pertahankan urutan pilihan pembeli. */
function normalizeTemplateIds(input: CreateOrderInput): string[] {
  const raw = input.templateIds && input.templateIds.length > 0
    ? input.templateIds
    : input.templateId
      ? [input.templateId]
      : [];
  return Array.from(
    new Set(raw.map((id) => String(id || '').trim()).filter(Boolean))
  );
}

/** Baris item order — dipakai endpoint pembeli & panel owner. */
export async function getOrderItems(orderId: string): Promise<OrderItemRecord[]> {
  if (!orderId) return [];
  const rows = await queryD1<OrderItemRecord>(
    `SELECT id, order_id, template_id, template_name, list_price,
            discount_amount, final_price, created_at
       FROM order_items
      WHERE order_id = ?
      ORDER BY created_at ASC`,
    [orderId]
  );
  return (rows || []).map((row) => ({
    ...row,
    list_price: Number(row.list_price || 0),
    discount_amount: Number(row.discount_amount || 0),
    final_price: Number(row.final_price || 0),
  }));
}

function normalizePaymentProofUrl(proofUrl: string): string | null {
  const trimmed = proofUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  // Jalur internal R2 proxy saat CLOUDFLARE_R2_PUBLIC_BASE_URL='/r2'
  if (trimmed.startsWith('/r2/orders/') && !trimmed.includes('..') && !trimmed.includes('\\')) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

    // SSRF guard — tolak host yang menunjuk ke jaringan internal/metadata.
    // Bukti bayar berasal dari input pembeli; tanpa guard ini attacker bisa
    // memaksa server fetch ke localhost / RFC1918 / link-local metadata
    // (mis. 169.254.169.254) lewat domain bukti palsu.
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.internal')) {
      return null;
    }
    if (/^127\./.test(hostname) || hostname === '::1' || hostname === '0.0.0.0') {
      return null;
    }
    // IPv4 literal private/link-local/loopback ranges (RFC1918 + 169.254 + 100.64 CGNAT).
    const ipv4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (a === 10 || a === 127 || a === 0 ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 168) ||
          (a === 169 && b === 254) ||
          (a === 100 && b >= 64 && b <= 127)) {
        return null;
      }
    }
    return url.toString();
  } catch {
    return null;
  }
}

async function resolveOrderAmount(
  baseAmount: number,
  config: PaymentConfig,
  forceUniqueAmount = false
): Promise<number> {
  if (!config.qrisUniqueAmountEnabled && !forceUniqueAmount) {
    return baseAmount;
  }

  const maxOffset = config.qrisUniqueAmountMaxOffset || DEFAULT_UNIQUE_AMOUNT_MAX_OFFSET;

  const usedRows = await queryD1<{ amount: number }>(
    `SELECT amount FROM orders
     WHERE status IN (?, ?, ?)
       AND amount > ?
       AND amount <= ?`,
    [
      ACTIVE_PAYMENT_STATUSES[0],
      ACTIVE_PAYMENT_STATUSES[1],
      ACTIVE_PAYMENT_STATUSES[2],
      baseAmount,
      baseAmount + maxOffset,
    ]
  );

  const usedOffsets = new Set(
    (usedRows || [])
      .map((row) => Number(row.amount) - baseAmount)
      .filter((offset) => Number.isInteger(offset) && offset >= 1 && offset <= maxOffset)
  );

  if (usedOffsets.size >= maxOffset) {
    throw new Error('Kode unik nominal untuk hari ini sudah habis. Silakan naikkan batas kode unik.');
  }

  // Probe mulai dari offset acak (wrap-around scan). Strategi "ambil yang
  // terkecil bebas" terbukti menyebabkan thundering herd: 100+ checkout
  // serentak semuanya memilih nominal yang sama, lalu gagal beruntun
  // ("Nominal unik sedang penuh") padahal kolam 999 slot masih kosong.
  const start = 1 + Math.floor(Math.random() * maxOffset);
  for (let step = 0; step < maxOffset; step += 1) {
    const offset = ((start - 1 + step) % maxOffset) + 1;
    if (!usedOffsets.has(offset)) {
      return baseAmount + offset;
    }
  }

  throw new Error('Kode unik nominal untuk hari ini sudah habis. Silakan naikkan batas kode unik.');
}

async function sendTelegramMessage(
  env: { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_ADMIN_CHAT_ID?: string },
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  const token = env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_ADMIN_CHAT_ID || process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!token || !chatId) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        reply_markup: replyMarkup
      })
    });
    return res.ok;
  } catch (err) {
    console.error('Failed to send Telegram message:', err);
    return false;
  }
}

async function sendOrderEmail({
  to,
  orderId,
  buyerName,
  amount,
  orderUrl,
}: {
  to: string;
  orderId: string;
  buyerName: string;
  amount: number;
  orderUrl: string;
}): Promise<{ sent: boolean; reason: string }> {
  const provider = (cleanEnvVar('NOTIFICATION_PROVIDER') || '').toLowerCase();
  if (provider !== 'resend') {
    return { sent: false, reason: 'NOTIFICATION_PROVIDER bukan resend' };
  }

  const apiKey = cleanEnvVar('NOTIFICATION_API_KEY');
  const from = cleanEnvVar('NOTIFICATION_DEFAULT_FROM');
  if (!apiKey || !from) {
    return { sent: false, reason: 'NOTIFICATION_API_KEY/DEFAULT_FROM kosong' };
  }

  const formattedAmount = `Rp ${amount.toLocaleString('id-ID')}`;

  // PM2 (audit 2026-12-10): nama pembeli = input publik → wajib di-escape di
  // bagian HTML (pola sama dengan sendActivationEmail). Teks polos tetap mentah.
  const buyerNameHtml = escapeTelegramHtml(buyerName);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        reply_to: cleanEnvVar('NOTIFICATION_ORDER_REPLY_TO') || DEFAULT_ORDER_EMAIL,
        subject: `Struk Pesanan ${orderId} — Portfolio OS`,
        text: [
          `Halo ${buyerName},`,
          '',
          `Pesanan Anda telah dibuat:`,
          `• Order ID: ${orderId}`,
          `• Total Bayar: ${formattedAmount}`,
          '',
          'Silakan selesaikan pembayaran melalui QRIS atau Transfer Bank sesuai nominal di atas.',
          '',
          'Simpan link ini untuk cek status pesanan Anda kapan saja:',
          orderUrl,
          '',
          'Setelah membayar, tunggu halaman pesanan berubah. Unggah foto bukti hanya jika status belum berubah.',
          '',
          `Syarat & Ketentuan: ${new URL(orderUrl).origin}/syarat-ketentuan`,
          `Kebijakan Privasi: ${new URL(orderUrl).origin}/kebijakan-privasi`,
          '',
          '— Portfolio OS',
        ].join('\n'),
        html: [
          `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
          `<h2 style="margin:0 0 4px">Struk Pesanan</h2>`,
          `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Portfolio OS</p>`,
          `<table style="width:100%;font-size:13px;border-collapse:collapse">`,
          `<tr><td style="padding:6px 0;color:#64748b">Order ID</td><td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">${orderId}</td></tr>`,
          `<tr><td style="padding:6px 0;color:#64748b">Nama</td><td style="padding:6px 0;text-align:right;font-weight:600">${buyerNameHtml}</td></tr>`,
          `<tr><td style="padding:6px 0;color:#64748b">Total Bayar</td><td style="padding:6px 0;text-align:right;font-weight:800;font-size:16px;color:#1e40af">${formattedAmount}</td></tr>`,
          `</table>`,
          `<hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0">`,
          `<p style="font-size:13px;margin:0 0 12px">Selesaikan pembayaran melalui <strong>QRIS</strong> atau <strong>Transfer Bank</strong> sesuai nominal di atas.</p>`,
          `<a href="${orderUrl}" style="display:inline-block;background:#1e40af;color:#fff;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none">Lihat Pesanan & Bayar</a>`,
          `<p style="font-size:11px;color:#94a3b8;margin:16px 0 0">Simpan email ini. Link di atas adalah akses Anda ke halaman pesanan untuk cek status kapan saja. Unggah foto bukti hanya jika status belum berubah.</p>`,
          `<p style="font-size:11px;color:#94a3b8;margin:12px 0 0">Make it Better Studio — <a href="${new URL(orderUrl).origin}/syarat-ketentuan" style="color:#64748b;text-decoration:underline">Syarat &amp; Ketentuan</a> · <a href="${new URL(orderUrl).origin}/kebijakan-privasi" style="color:#64748b;text-decoration:underline">Kebijakan Privasi</a></p>`,
          `</div>`,
        ].join(''),
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `Resend menolak (HTTP ${res.status})` };
    }
    return { sent: true, reason: 'ok' };
  } catch (err) {
    console.error('[sendOrderEmail] Failed:', err);
    return { sent: false, reason: (err as Error).message };
  }
}

async function sendOrderExpiredEmail({
  to,
  orderId,
  buyerName,
  desiredSlug,
  checkoutUrl,
  earlyPoolRelease = false,
}: {
  to: string;
  orderId: string;
  buyerName: string;
  desiredSlug: string;
  checkoutUrl: string;
  earlyPoolRelease?: boolean;
}): Promise<boolean> {
  const provider = (cleanEnvVar('NOTIFICATION_PROVIDER') || '').toLowerCase();
  if (provider !== 'resend') return false;

  const apiKey = cleanEnvVar('NOTIFICATION_API_KEY');
  const from = cleanEnvVar('NOTIFICATION_DEFAULT_FROM');
  if (!apiKey || !from) return false;

  // PM2 (audit 2026-12-10): nama & slug = input publik → escape di HTML.
  const buyerNameHtml = escapeTelegramHtml(buyerName);
  const desiredSlugHtml = escapeTelegramHtml(desiredSlug);
  const reasonText = earlyPoolRelease
    ? `Pesanan ${orderId} yang belum dibayar telah kedaluwarsa lebih awal karena antrean kode unik pembayaran sedang penuh.`
    : `Batas waktu pembayaran ${PENDING_PAYMENT_EXPIRY_HOURS} jam untuk pesanan ${orderId} telah berakhir.`;
  const reasonHtml = earlyPoolRelease
    ? `Pesanan <code style="font-family:monospace;font-weight:bold">${escapeTelegramHtml(orderId)}</code> yang belum dibayar telah kedaluwarsa lebih awal karena antrean kode unik pembayaran sedang penuh.`
    : `Batas waktu pembayaran ${PENDING_PAYMENT_EXPIRY_HOURS} jam untuk pesanan <code style="font-family:monospace;font-weight:bold">${escapeTelegramHtml(orderId)}</code> telah berakhir.`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        reply_to: cleanEnvVar('NOTIFICATION_ORDER_REPLY_TO') || DEFAULT_ORDER_EMAIL,
        subject: `⏳ Pesanan ${orderId} Telah Kedaluwarsa — Portfolio OS`,
        text: [
          `Halo ${buyerName},`,
          '',
          reasonText,
          `Nominal unik dan reservasi slug '${desiredSlug}' telah dilepas oleh sistem.`,
          '',
          'Jika Anda masih berminat untuk membuat website portofolio, silakan buat pesanan baru:',
          checkoutUrl,
          '',
          `Syarat & Ketentuan: ${new URL(checkoutUrl).origin}/syarat-ketentuan`,
          `Kebijakan Privasi: ${new URL(checkoutUrl).origin}/kebijakan-privasi`,
          '',
          '— Portfolio OS',
        ].join('\n'),
        html: [
          `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
          `<h2 style="margin:0 0 4px;color:#d97706">Pesanan Kedaluwarsa</h2>`,
          `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Portfolio OS</p>`,
          `<p style="font-size:13px;color:#334155">Halo <strong>${buyerNameHtml}</strong>,</p>`,
          `<p style="font-size:13px;color:#334155">${reasonHtml}</p>`,
          `<div style="background:#fffbeb;border:1px solid #fef3c7;border-radius:8px;padding:12px;margin:16px 0;font-size:12px;color:#92400e">`,
          `Nominal unik dan reservasi slug <strong>${desiredSlugHtml}</strong> telah dilepas oleh sistem.`,
          `</div>`,
          `<p style="font-size:13px;margin:0 0 16px">Jika Anda masih berminat membuat website portofolio, silakan buat pesanan baru di bawah ini:</p>`,
          `<a href="${checkoutUrl}" style="display:inline-block;background:#d97706;color:#fff;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none">Buat Pesanan Baru</a>`,
          `<p style="font-size:11px;color:#94a3b8;margin:14px 0 0">Make it Better Studio — <a href="${new URL(checkoutUrl).origin}/syarat-ketentuan" style="color:#64748b;text-decoration:underline">Syarat &amp; Ketentuan</a> · <a href="${new URL(checkoutUrl).origin}/kebijakan-privasi" style="color:#64748b;text-decoration:underline">Kebijakan Privasi</a></p>`,
          `</div>`,
        ].join(''),
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[sendOrderExpiredEmail] Failed:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Auto-Cancellation Notices (audit business flow 2026-10-06)
// ---------------------------------------------------------------------------

/**
 * Email ke pembeli saat pesanan DIBATALKAN OTOMATIS (7 hari tak selesai
 * diverifikasi). Sebelum perbaikan ini pembatalan otomatis terjadi senyap —
 * pembeli yang sudah membayar tidak pernah diberi kabar.
 */
async function sendOrderCanceledEmail({
  to,
  orderId,
  buyerName,
  desiredSlug,
  checkoutUrl,
  refundPending = false,
}: {
  to: string;
  orderId: string;
  buyerName: string;
  desiredSlug: string;
  checkoutUrl: string;
  refundPending?: boolean;
}): Promise<boolean> {
  const provider = (cleanEnvVar('NOTIFICATION_PROVIDER') || '').toLowerCase();
  if (provider !== 'resend') return false;

  const apiKey = cleanEnvVar('NOTIFICATION_API_KEY');
  const from = cleanEnvVar('NOTIFICATION_DEFAULT_FROM');
  if (!apiKey || !from) return false;

  // PM2 (audit 2026-12-10): nama & slug = input publik → escape di HTML.
  const buyerNameHtml = escapeTelegramHtml(buyerName);
  const desiredSlugHtml = escapeTelegramHtml(desiredSlug);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        reply_to: cleanEnvVar('NOTIFICATION_ORDER_REPLY_TO') || DEFAULT_ORDER_EMAIL,
        subject: refundPending
          ? `Pesanan ${orderId} Dibatalkan — Portfolio OS`
          : `🚫 Pesanan ${orderId} Dibatalkan Otomatis — Portfolio OS`,
        text: [
          `Halo ${buyerName},`,
          '',
          refundPending
            ? `Pesanan ${orderId} (slug '${desiredSlug}') telah dibatalkan.`
            : `Pesanan ${orderId} (slug '${desiredSlug}') dibatalkan otomatis karena bukti pembayaran tidak selesai diverifikasi dalam 7 hari.`,
          '',
          refundPending
            ? `Jika Anda sudah membayar, pengembalian dana diproses manual. Buka halaman pesanan atau hubungi kami dengan Order ID ${orderId}.`
            : `Jika Anda SUDAH MENTRANSFER: mohon maaf — segera hubungi kami dengan menyebutkan ID pesanan ${orderId}. Pesanan bisa dibuka kembali dan pembayaran diverifikasi manual, lalu Anda cukup upload ulang bukti bayar.`,
          '',
          'Jika Anda BELUM membayar, pesanan baru bisa dibuat kembali di sini:',
          checkoutUrl,
          '',
          `Syarat & Ketentuan: ${new URL(checkoutUrl).origin}/syarat-ketentuan`,
          `Kebijakan Privasi: ${new URL(checkoutUrl).origin}/kebijakan-privasi`,
          '',
          '— Portfolio OS',
        ].join('\n'),
        html: [
          `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
          `<h2 style="margin:0 0 4px;color:#dc2626">${refundPending ? 'Pesanan Dibatalkan' : 'Pesanan Dibatalkan Otomatis'}</h2>`,
          `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Portfolio OS</p>`,
          `<p style="font-size:13px;color:#334155">Halo <strong>${buyerNameHtml}</strong>,</p>`,
          refundPending
            ? `<p style="font-size:13px;color:#334155">Pesanan <code style="font-family:monospace;font-weight:bold">${orderId}</code> (slug <strong>${desiredSlugHtml}</strong>) telah dibatalkan.</p>`
            : `<p style="font-size:13px;color:#334155">Pesanan <code style="font-family:monospace;font-weight:bold">${orderId}</code> (slug <strong>${desiredSlugHtml}</strong>) dibatalkan otomatis karena bukti pembayaran tidak selesai diverifikasi dalam 7 hari.</p>`,
          `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px;margin:16px 0;font-size:12px;color:#991b1b">`,
          refundPending
            ? `<strong>Sudah membayar?</strong> Pengembalian dana diproses manual. Buka halaman pesanan atau hubungi kami dengan Order ID ${orderId}.`
            : `<strong>Sudah mentransfer?</strong> Mohon maaf — segera hubungi kami dengan menyebutkan ID pesanan ${orderId}. Pesanan bisa dibuka kembali, lalu Anda cukup upload ulang bukti bayar.`,
          `</div>`,
          `<p style="font-size:13px;margin:0 0 16px">Belum membayar dan masih berminat? Buat pesanan baru:</p>`,
          `<a href="${checkoutUrl}" style="display:inline-block;background:#d97706;color:#fff;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none">Buat Pesanan Baru</a>`,
          `<p style="font-size:11px;color:#94a3b8;margin:14px 0 0">Make it Better Studio — <a href="${new URL(checkoutUrl).origin}/syarat-ketentuan" style="color:#64748b;text-decoration:underline">Syarat &amp; Ketentuan</a> · <a href="${new URL(checkoutUrl).origin}/kebijakan-privasi" style="color:#64748b;text-decoration:underline">Kebijakan Privasi</a></p>`,
          `</div>`,
        ].join(''),
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[sendOrderCanceledEmail] Failed:', err);
    return false;
  }
}

/**
 * Notifikasi Telegram ke admin saat order dibatalkan otomatis, lengkap dengan
 * tombol "Buka Kembali" (callback `reopen_{id}` ditangani webhook Telegram).
 * Satu-satunya "panel" order yang nyaman dipakai owner non-teknis.
 * Best-effort: kegagalan kirim tidak boleh menghentikan sweep.
 */
async function notifyAutoCanceledOrder(order: {
  id: string;
  buyer_name: string;
  desired_slug: string;
}): Promise<void> {
  const text =
    `⚠️ <b>ORDER DIBATALKAN OTOMATIS (7 HARI)</b>\n\n` +
    `ID: <code>${escapeTelegramHtml(order.id)}</code>\n` +
    `Slug: <code>${escapeTelegramHtml(order.desired_slug)}</code>\n` +
    `Pembeli: ${escapeTelegramHtml(order.buyer_name)}\n\n` +
    `Bukti bayar tidak selesai diverifikasi dalam 7 hari. Bukti ditahan. ` +
    `Jika uangnya sudah masuk, transfer balik manual lalu unggah bukti refund di panel. ` +
    `Buka kembali hanya jika refund belum selesai.`;

  const replyMarkup = {
    inline_keyboard: [[{ text: '♻️ Buka Kembali Order', callback_data: `reopen_${order.id}` }]],
  };

  await sendTelegramMessage({}, text, replyMarkup);
}

// ---------------------------------------------------------------------------
// Activation Handoff Email
// ---------------------------------------------------------------------------

/**
 * Email aktivasi — dikirim saat pembayaran TERVERIFIKASI.
 *
 * Keputusan owner (rencana hapus konsep tenant, 2026-10-07): email ini JUJUR.
 * Aktivasi hanya berarti "pembayaran masuk, website disiapkan" — website
 * BELUM online (dideploy manual lewat portal onboarding). Isinya: ringkasan
 * order + janji online maksimal 1×24 jam setelah email ini (antrean ramai
 * dikabari lewat WhatsApp) + akses login diserahkan lewat WhatsApp.
 * TANPA tombol/link website — tidak ada URL yang bisa dibuka saat email ini
 * dikirim. Kabar "Website Sudah Online" dikirim portal setelah deploy sukses
 * (lihat scripts/onboarding/server.ts, PK2).
 *
 * Best-effort: kegagalan email tidak boleh membatalkan aktivasi yang sudah
 * ter-commit ke D1, jadi pemanggilan dibungkus try/catch.
 */
async function sendActivationEmail({
  to,
  orderId,
  buyerName,
  amount,
}: {
  to: string;
  orderId: string;
  buyerName: string;
  amount?: number;
}): Promise<boolean> {
  if (!to || !orderId) return false;

  const provider = (cleanEnvVar('NOTIFICATION_PROVIDER') || '').toLowerCase();
  if (provider !== 'resend') return false;

  const apiKey = cleanEnvVar('NOTIFICATION_API_KEY');
  const from = cleanEnvVar('NOTIFICATION_DEFAULT_FROM');
  if (!apiKey || !from) return false;

  const nameText = buyerName.trim() || 'Pelanggan';
  const amountValue = typeof amount === 'number' && amount > 0 ? amount : null;
  const amountText = amountValue ? `• Total Bayar: Rp ${amountValue.toLocaleString('id-ID')}` : '';

  // Versi HTML memakai nilai yang sudah di-escape (nama pembeli adalah input
  // pengguna) — teks polos tetap memakai nilai mentah.
  const nameHtml = escapeTelegramHtml(nameText);
  const amountHtml = amountValue
    ? `<tr><td style="padding:6px 0;color:#64748b">Total Bayar</td><td style="padding:6px 0;text-align:right;font-weight:800;font-size:16px;color:#1e40af">Rp ${amountValue.toLocaleString('id-ID')}</td></tr>`
    : '';

  try {
    const legalBase = getPublicBaseUrl().replace(/\/+$/, '');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        reply_to: cleanEnvVar('NOTIFICATION_SUPPORT_REPLY_TO') || DEFAULT_SUPPORT_EMAIL,
        subject: `✅ Pembayaran Terverifikasi — Website Sedang Disiapkan`,
        text: [
          `Halo ${nameText},`,
          '',
          'Pembayaran Anda sudah kami verifikasi. Terima kasih! 🙏',
          '',
          'Ringkasan order:',
          `• Order ID: ${orderId}`,
          amountText,
          '',
          'Langkah selanjutnya:',
          '• Website Anda sedang disiapkan dan akan online paling lambat 1×24 jam kerja setelah email ini.',
          '• Jika antrean order sedang ramai, kami mengantrikan Anda dan mengabari lewat WhatsApp.',
          '• Akses login ke pengaturan website akan kami serahkan lewat WhatsApp.',
          '',
          'Simpan email ini sebagai bukti pembayaran Anda.',
          '',
          `Syarat & Ketentuan: ${legalBase}/syarat-ketentuan`,
          `Kebijakan Privasi: ${legalBase}/kebijakan-privasi`,
          '',
          '— Make it Better Studio',
        ]
          .filter(Boolean)
          .join('\n'),
        html: [
          `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
          `<h2 style="margin:0 0 4px">✅ Pembayaran Terverifikasi</h2>`,
          `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Website Sedang Disiapkan — Make it Better Studio</p>`,
          `<p style="font-size:13px;color:#334155">Halo <strong>${nameHtml}</strong>, pembayaran Anda sudah kami verifikasi. Terima kasih! 🙏</p>`,
          `<table style="width:100%;font-size:13px;border-collapse:collapse">`,
          `<tr><td style="padding:6px 0;color:#64748b">Order ID</td><td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">${escapeTelegramHtml(orderId)}</td></tr>`,
          amountHtml,
          `</table>`,
          `<hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0">`,
          `<p style="font-size:13px;color:#334155;margin:16px 0 0"><strong>Langkah selanjutnya:</strong></p>`,
          `<ul style="font-size:13px;color:#334155;padding-left:18px;margin:8px 0 0">`,
          `<li>Website Anda sedang disiapkan — online paling lambat <strong>1×24 jam kerja</strong> setelah email ini.</li>`,
          `<li>Jika antrean order sedang ramai, kami mengantrikan Anda dan mengabari lewat WhatsApp.</li>`,
          `<li>Akses login ke pengaturan website akan kami serahkan lewat WhatsApp.</li>`,
          `</ul>`,
          `<p style="font-size:11px;color:#94a3b8;margin:16px 0 0">Simpan email ini sebagai bukti pembayaran Anda.</p>`,
          `<p style="font-size:11px;color:#94a3b8;margin:12px 0 0">Make it Better Studio — <a href="${legalBase}/syarat-ketentuan" style="color:#64748b;text-decoration:underline">Syarat &amp; Ketentuan</a> · <a href="${legalBase}/kebijakan-privasi" style="color:#64748b;text-decoration:underline">Kebijakan Privasi</a></p>`,
          `</div>`,
        ].join(''),
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[sendActivationEmail] Failed:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Access Token Verification
// ---------------------------------------------------------------------------

/**
 * Verifies a plaintext access token against the stored hash for an order.
 * Returns true if the token matches, false otherwise.
 *
 * SECURITY FIX (audit 2026-09-29): token juga kadaluarsa berdasarkan umur
 * order — tautan `?token=` yang bocor (riwayat browser, log) tidak berlaku
 * selamanya. Order aktif (status aktif) tetap memakai jendela alaminya;
 * order terminal ditutup 90 hari setelah `created_at`.
 */
const ORDER_TOKEN_MAX_AGE_DAYS = 90;

export async function verifyOrderAccessToken(orderId: string, token: string): Promise<boolean> {
  if (!orderId || !token) return false;
  const rows = await queryD1<{ access_token_hash: string | null; created_at?: string }>(
    'SELECT access_token_hash, created_at FROM orders WHERE id = ?',
    [orderId]
  );
  const row = rows[0];
  if (!row?.access_token_hash) return false;
  if (row.created_at) {
    const ageMs = Date.now() - new Date(row.created_at).getTime();
    if (ageMs > ORDER_TOKEN_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) return false;
  }
  const inputHash = hashAccessToken(token);
  if (inputHash.length !== row.access_token_hash.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(inputHash, 'hex'),
    Buffer.from(row.access_token_hash, 'hex')
  );
}

// ---------------------------------------------------------------------------
// Create Order
// ---------------------------------------------------------------------------

export async function createOrder(
  input: CreateOrderInput,
  env: { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_ADMIN_CHAT_ID?: string; APP_BASE_URL?: string } = {}
): Promise<{
  success: boolean;
  order?: OrderRecord;
  accessToken?: string;
  error?: string;
  code?: 'COUPON_INVALID' | 'COUPON_EXHAUSTED' | 'TEMPLATE_INVALID' | 'TEMPLATE_NOT_ORDERABLE';
}> {
  const slugLower = input.desiredSlug.trim().toLowerCase();
  const now = new Date();
  const createdAt = now.toISOString();
  const updatedAt = createdAt;

  // Validasi template di chokepoint ini (satu-satunya penulis orders.template_id):
  // `?template=` dari client mana pun tidak boleh menyimpan ID arbitrer yang nanti
  // dipakai saat provisioning (audit 2026-11-12).
  const templateIds = normalizeTemplateIds(input);
  if (templateIds.length === 0) {
    return {
      success: false,
      code: 'TEMPLATE_INVALID',
      error: 'Pilih minimal satu template sebelum memesan.',
    };
  }
  if (templateIds.length > TEMPLATES.length) {
    return {
      success: false,
      code: 'TEMPLATE_INVALID',
      error: 'Jumlah template melebihi katalog yang tersedia.',
    };
  }
  const unknownTemplate = templateIds.find((id) => !getTemplate(id));
  if (unknownTemplate) {
    return {
      success: false,
      code: 'TEMPLATE_INVALID',
      error: 'Template tidak dikenal. Silakan pilih salah satu template yang tersedia.',
    };
  }

  // BB6 (audit 2026-12-10): template ber-`orderable: false` tidak boleh dibeli
  // lewat API (sakelar stop-jual yang didokumentasikan di
  // docs/operations/template-purchase-flow.md §12). UI marketing menyaringnya
  // sendiri; ini penegakan di jalur server.
  const notOrderable = templateIds.find((id) => getTemplate(id)?.orderable === false);
  if (notOrderable) {
    return {
      success: false,
      code: 'TEMPLATE_NOT_ORDERABLE',
      error: 'Template ini sedang tidak dijual. Silakan pilih template lain.',
    };
  }

  // Jalur lama (satu template, tanpa kupon) dipertahankan persis seperti
  // sebelumnya supaya alur chat-first admin & klien lama tidak berubah.
  // `templateIds` (array) menandai checkout baru yang boleh multi-template.
  const legacySinglePath =
    !Array.isArray(input.templateIds) && templateIds.length <= 1 && !input.couponCode;

  await expireStalePendingOrders(createdAt);

  // Validate Slug Availability — allow renewal/upgrade when the slug belongs
  // to an existing active site of the same buyer email (order is created by the
  // site owner themselves; activation then follows the upgrade path).
  const buyerEmailLower = input.buyerEmail.trim().toLowerCase();
  const available = await isSlugAvailable(slugLower);
  if (!available) {
    return { success: false, error: 'Slug tidak tersedia atau sudah digunakan. Silakan pilih slug lain.' };
  }

  let orderId = '';
  let accessToken = '';
  const expiresAt = new Date(
    now.getTime() + PENDING_PAYMENT_EXPIRY_HOURS * 60 * 60 * 1000
  ).toISOString();
  const paymentConfig = await getPaymentConfig();
  if (!paymentConfig.isActive) {
    return { success: false, error: 'Pembayaran sedang tidak aktif. Silakan coba lagi nanti.' };
  }

  // M5: dedupe — buyer tidak boleh menumpuk banyak order aktif untuk slug yang
  // sama (mengunci reservasi slug & nominal, dan membanjiri notif Telegram).
  const duplicateRows = await queryD1<{ id: string }>(
    `SELECT id FROM orders
     WHERE LOWER(buyer_email) = ?
       AND LOWER(desired_slug) = ?
       AND status IN (?, ?, ?)
     LIMIT 1`,
    [buyerEmailLower, slugLower, ...ACTIVE_PAYMENT_STATUSES]
  );
  if (duplicateRows.length > 0) {
    return {
      success: false,
      error: `Anda sudah memiliki pesanan aktif dengan slug ini (${duplicateRows[0].id}). Gunakan tautan dari email Anda, atau hubungi admin bila ingin mengganti slug.`,
    };
  }

  // Nominal dasar = harga dari D1 (panel admin "Harga Jual"); `input.amount`
  // hanya dipakai test/executor eksternal — route checkout tidak pernah
  // meneruskan amount dari klien. Pada jalur multi-template `input.amount`
  // berarti harga per template (bukan total).
  const listPrice = Math.max(0, Math.floor(input.amount ?? (await getBasePrice())));
  let quote: QuoteResult | null = null;
  let couponRecord: Awaited<ReturnType<typeof getCouponByCode>> = null;

  if (!legacySinglePath) {
    const items = templateIds.map((templateId) => ({ templateId, listPrice }));
    const bundleTiers = items.length > 1 ? await getBundleTiers() : [];
    let couponRule = null;

    if (input.couponCode) {
      const evaluation = await evaluateCoupon(input.couponCode, items, now, buyerEmailLower);
      if (!evaluation.usable || !evaluation.rule) {
        return {
          success: false,
          code: 'COUPON_INVALID',
          error: evaluation.reason || PUBLIC_COUPON_ERROR,
        };
      }
      couponRule = evaluation.rule;
      couponRecord = evaluation.record ?? null;
    }

    quote = computeQuote({ items, bundleTiers, coupon: couponRule });
  }

  const baseAmount = legacySinglePath ? listPrice : (quote?.total ?? listPrice);
  let amount = baseAmount;
  let forceUniqueAmount = false;
  let releasedStaleUniqueSlots = false;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    // Regenerate id/token per attempt: jika UNIQUE constraint orders.id tabrakan
    // (sangat jarang), coba lagi dengan id baru sampai 3x sebelum menyerah.
    const attemptOrderId = generateOrderId();
    const attemptAccessToken = generateAccessToken();

    try {
      amount = Math.floor(await resolveOrderAmount(baseAmount, paymentConfig, forceUniqueAmount));
    } catch (err) {
      if (err instanceof Error && err.message.includes('Kode unik nominal')) {
        // Kolam kode unik penuh (audit MEDIUM 2026-10-10 / keputusan owner):
        // sekali saja per order, bebaskan slot dari pesanan pending_payment
        // tua (usia > 6 jam; expires_at = created+12h -> cutoff now+6h) lewat
        // sapuan darurat, lalu alokasi ulang pada attempt berikutnya. Sapuan
        // ini HANYA menyentuh pending_payment — aktivasi macet & batal-7-hari
        // tetap memakai waktu sebenarnya (lihat signature expireStalePendingOrders).
        if (!releasedStaleUniqueSlots && attempt < 2) {
          releasedStaleUniqueSlots = true;
          await expireStalePendingOrders(
            createdAt,
            new Date(
              now.getTime() +
                (PENDING_PAYMENT_EXPIRY_HOURS - UNIQUE_POOL_RELEASE_AGE_HOURS) * 60 * 60 * 1000
            ).toISOString()
          );
          continue;
        }
        return { success: false, error: 'Nominal unik sedang penuh. Silakan coba lagi.' };
      }
      throw err;
    }

    try {
      // SECURITY FIX (audit 2026-09-29): templateId diterima route checkout
      // tapi sebelumnya tidak pernah ikut INSERT — pilihan template buyer
      // hilang diam-diam. Kolom `template_id` sudah ada di schema orders.
      // v1.3.93: `template_id` = template utama (item pertama); seluruh
      // pilihan disimpan di `order_items`.
      const subtotalValue = legacySinglePath ? baseAmount : (quote?.subtotal ?? baseAmount);
      const discountValue = legacySinglePath ? 0 : (quote?.appliedDiscount ?? 0);
      const couponValue =
        !legacySinglePath && quote?.appliedSource === 'coupon' && couponRecord
          ? couponRecord.code
          : null;

      const termsAcceptedAtValue = input.termsAcceptedAt ?? null;

      await queryD1(
        `INSERT INTO orders (
          id, desired_slug, buyer_name, buyer_email, buyer_whatsapp,
          amount, subtotal, discount_total, coupon_code, payment_method,
          access_token_hash, status, expires_at, created_at, updated_at, template_id,
          terms_accepted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual_qris', ?, 'pending_payment', ?, ?, ?, ?, ?)`,
        [
          attemptOrderId,
          slugLower,
          input.buyerName.trim(),
          input.buyerEmail.trim().toLowerCase(),
          input.buyerWhatsapp.trim(),
          amount,
          subtotalValue,
          discountValue,
          couponValue,
          hashAccessToken(attemptAccessToken),
          expiresAt,
          createdAt,
          updatedAt,
          templateIds[0] ?? null,
          termsAcceptedAtValue,
        ]
      );
      orderId = attemptOrderId;
      accessToken = attemptAccessToken;
      break;
    } catch (err) {
      if (isUniqueConstraintError(err, 'desired_slug')) {
        return { success: false, error: 'Slug tidak tersedia atau sudah digunakan. Silakan pilih slug lain.' };
      }
      if (isUniqueConstraintError(err, 'amount') && attempt < 2) {
        forceUniqueAmount = true;
        continue;
      }
      if (isUniqueConstraintError(err, 'amount')) {
        return { success: false, error: 'Nominal unik sedang penuh. Silakan coba lagi.' };
      }
      if (isUniqueConstraintError(err, 'id') && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  // Simpan rincian item + reservasi kuota kupon (selalu catat order_items agar struk rinci).
  // Order sudah memegang slug & nominal pada titik ini; kegagalan di sini
  // menghapus order supaya pembeli tidak menerima tagihan yang salah.
  const itemsToInsert =
    !legacySinglePath && quote
      ? quote.items
      : templateIds.map((templateId) => ({
          templateId,
          listPrice,
          discount: 0,
          finalPrice: listPrice,
        }));

  if (itemsToInsert.length > 0) {
    try {
      for (const item of itemsToInsert) {
        await queryD1(
          `INSERT OR IGNORE INTO order_items
             (id, order_id, template_id, template_name, list_price,
              discount_amount, final_price, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `itm-${orderId}-${item.templateId}`,
            orderId,
            item.templateId,
            formatTemplateName(item.templateId),
            item.listPrice,
            item.discount,
            item.finalPrice,
            createdAt,
          ]
        );
      }

      if (!legacySinglePath && quote?.appliedSource === 'coupon' && couponRecord) {
        const reserved = await reserveCouponRedemption(couponRecord, {
          orderId,
          buyerEmail: input.buyerEmail,
          discount: quote.appliedDiscount,
        });
        if (!reserved) {
          await rollbackDraftOrder(orderId, 'createOrder:couponExhausted');
          return {
            success: false,
            code: 'COUPON_EXHAUSTED',
            error: 'Kupon baru saja mencapai batas pemakaian. Silakan coba lagi tanpa kupon.',
          };
        }
      }
    } catch (err) {
      console.error(`[createOrder] Gagal menyimpan rincian order ${orderId}:`, err);
      await rollbackDraftOrder(orderId, 'createOrder:itemInsertError');
      return {
        success: false,
        error: 'Gagal menyimpan rincian pesanan. Silakan coba lagi.',
      };
    }
  }

  const newOrder: OrderRecord = {
    id: orderId,
    template_id: templateIds[0] ?? null,
    desired_slug: slugLower,
    buyer_name: input.buyerName.trim(),
    buyer_email: input.buyerEmail.trim().toLowerCase(),
    buyer_whatsapp: input.buyerWhatsapp.trim(),
    amount,
    subtotal: legacySinglePath ? baseAmount : (quote?.subtotal ?? baseAmount),
    discount_total: legacySinglePath ? 0 : (quote?.appliedDiscount ?? 0),
    coupon_code:
      !legacySinglePath && quote?.appliedSource === 'coupon' && couponRecord
        ? couponRecord.code
        : null,
    payment_method: 'manual_qris',
    terms_accepted_at: input.termsAcceptedAt ?? null,
    status: 'pending_payment',
    expires_at: expiresAt,
    created_at: createdAt,
    updated_at: updatedAt
  };

  // v1.6.8: Notifikasi Telegram order baru (pending_payment) sengaja ditunda —
  // Telegram owner hanya berbunyi saat pembeli mengunggah/mengonfirmasi bukti
  // bayar di `uploadPaymentProof` agar fake order tidak membanjiri Telegram.
  // Semua order pending tetap tercatat rapi di Workspace -> Pesanan.

  // Send order confirmation email to buyer with direct link to order page
  const baseUrl = env.APP_BASE_URL || getPublicBaseUrl();
  const orderUrl = `${baseUrl}/orders/${orderId}?token=${accessToken}`;
  const emailResult = await sendOrderEmail({
    to: input.buyerEmail.trim().toLowerCase(),
    orderId,
    buyerName: input.buyerName.trim(),
    amount,
    orderUrl,
  });

  // Jangan kirim Telegram pada fase pending_payment meski email struk gagal
  // (review adversarial v1.6.8: email invalid/Resend 422 bisa dipakai bot untuk
  // tetap membanjiri Telegram). Pembeli langsung diarahkan ke halaman order +
  // link tetap tercatat di Workspace -> Pesanan & log server.
  if (
    !emailResult.sent &&
    (cleanEnvVar('NOTIFICATION_PROVIDER') || '').toLowerCase() === 'resend'
  ) {
    console.warn(`[createOrder] Email struk gagal terkirim untuk ${orderId}: ${emailResult.reason}`);
  }

  return { success: true, order: newOrder, accessToken };
}

/** Nominal dasar order tes QRIS. Harga jual publik dan lantai Rp50.000 tidak dipakai. */
export const QRIS_TEST_AMOUNT_MIN = 1000;
export const QRIS_TEST_AMOUNT_MAX = 10_000;

const TEST_ORDER_REFUSE_ACTIVATE =
  'Order tes QRIS tidak bisa diaktifkan. Cek deteksi, lalu batalkan order ini.';

function isTestOrderFlag(value: unknown): boolean {
  return Number(value) === 1;
}

/**
 * Order owner untuk uji pencocokan notifikasi QRIS.
 * Tidak membaca harga jual publik, tidak mengirim email pembeli, dan ditandai `is_test`.
 */
export async function createQrisTestOrder(
  baseAmount: number
): Promise<{
  success: boolean;
  order?: OrderRecord;
  accessToken?: string;
  error?: string;
}> {
  if (!Number.isInteger(baseAmount) || baseAmount < QRIS_TEST_AMOUNT_MIN || baseAmount > QRIS_TEST_AMOUNT_MAX) {
    return {
      success: false,
      error: `Nominal tes harus bilangan bulat Rp ${QRIS_TEST_AMOUNT_MIN.toLocaleString('id-ID')}–Rp ${QRIS_TEST_AMOUNT_MAX.toLocaleString('id-ID')}.`,
    };
  }

  const createdAt = new Date().toISOString();
  await expireStalePendingOrders(createdAt);

  const paymentConfig = await getPaymentConfig();
  if (!paymentConfig.isActive) {
    return { success: false, error: 'Pembayaran sedang tidak aktif. Aktifkan QRIS dulu sebelum uji.' };
  }

  const templateId = TEMPLATES.find((template) => template.orderable !== false)?.id ?? 'os-desktop';
  const expiresAt = new Date(
    Date.now() + PENDING_PAYMENT_EXPIRY_HOURS * 60 * 60 * 1000
  ).toISOString();

  let orderId = '';
  let accessToken = '';
  let amount = 0;
  let slugLower = '';

  for (let attempt = 0; attempt < 3; attempt += 1) {
    slugLower = `tes-qris-${crypto.randomBytes(4).toString('hex')}`;
    const slugFree = await isSlugAvailable(slugLower);
    if (!slugFree) continue;

    try {
      amount = await resolveOrderAmount(baseAmount, paymentConfig, true);
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Kode unik nominal tes tidak tersedia.',
      };
    }

    const attemptOrderId = generateOrderId();
    const attemptAccessToken = generateAccessToken();
    const updatedAt = new Date().toISOString();

    try {
      await queryD1(
        `INSERT INTO orders (
          id, desired_slug, buyer_name, buyer_email, buyer_whatsapp,
          amount, subtotal, discount_total, coupon_code, payment_method,
          access_token_hash, status, expires_at, created_at, updated_at, template_id,
          terms_accepted_at, is_test
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, 'manual_qris', ?, 'pending_payment', ?, ?, ?, ?, NULL, 1)`,
        [
          attemptOrderId,
          slugLower,
          'Order tes QRIS',
          'qris-test@invalid.local',
          '080000000000',
          amount,
          baseAmount,
          hashAccessToken(attemptAccessToken),
          expiresAt,
          createdAt,
          updatedAt,
          templateId,
        ]
      );
      orderId = attemptOrderId;
      accessToken = attemptAccessToken;
      break;
    } catch (err) {
      if (isUniqueConstraintError(err, 'desired_slug') || isUniqueConstraintError(err, 'id')) {
        continue;
      }
      if (isUniqueConstraintError(err, 'amount') && attempt < 2) {
        continue;
      }
      if (isUniqueConstraintError(err, 'amount')) {
        return { success: false, error: 'Nominal unik sedang penuh. Silakan coba lagi.' };
      }
      throw err;
    }
  }

  if (!orderId || !accessToken) {
    return { success: false, error: 'Gagal membuat order tes. Silakan coba lagi.' };
  }

  try {
    await queryD1(
      `INSERT OR IGNORE INTO order_items
         (id, order_id, template_id, template_name, list_price,
          discount_amount, final_price, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        `itm-${orderId}-${templateId}`,
        orderId,
        templateId,
        formatTemplateName(templateId),
        baseAmount,
        baseAmount,
        createdAt,
      ]
    );
  } catch (err) {
    console.error(`[createQrisTestOrder] Gagal menyimpan rincian order ${orderId}:`, err);
    await rollbackDraftOrder(orderId, 'createQrisTestOrder:itemInsertError');
    return { success: false, error: 'Gagal menyimpan rincian order tes. Silakan coba lagi.' };
  }

  const newOrder: OrderRecord = {
    id: orderId,
    template_id: templateId,
    desired_slug: slugLower,
    buyer_name: 'Order tes QRIS',
    buyer_email: 'qris-test@invalid.local',
    buyer_whatsapp: '080000000000',
    amount,
    subtotal: baseAmount,
    discount_total: 0,
    coupon_code: null,
    payment_method: 'manual_qris',
    is_test: 1,
    status: 'pending_payment',
    expires_at: expiresAt,
    created_at: createdAt,
    updated_at: createdAt,
  };

  return { success: true, order: newOrder, accessToken };
}

// ---------------------------------------------------------------------------
// Upload Payment Proof
// ---------------------------------------------------------------------------

// Upload Payment Proof
// ---------------------------------------------------------------------------

/** Statuses that are allowed to upload payment proof */
const PROOF_ALLOWED_STATUSES = new Set(['pending_payment', 'waiting_verification', 'expired']);

async function rollbackDraftOrder(orderId: string, context: string): Promise<void> {
  try {
    await releaseCouponRedemption(orderId);
  } catch (releaseErr) {
    console.error(`[${context}] Gagal lepas kupon order ${orderId}:`, releaseErr);
  }
  try {
    await queryD1('DELETE FROM order_items WHERE order_id = ?', [orderId]);
  } catch (delErr) {
    console.error(`[${context}] Gagal hapus order_items order ${orderId}:`, delErr);
  }
  try {
    await queryD1('DELETE FROM orders WHERE id = ?', [orderId]);
  } catch (delErr) {
    console.error(`[${context}] Gagal hapus order ${orderId}:`, delErr);
  }
}

/**
 * Validasi awal sebelum mengunggah file bukti ke R2 agar order fiktif atau
 * yang berstatus terminal tidak meninggalkan objek di bucket.
 */
export async function validateOrderForProofUpload(
  orderId: string,
  options: { requireTermsAccepted?: boolean; hasTermsAccepted?: boolean } = {}
): Promise<{ allowed: boolean; statusCode?: number; error?: string }> {
  const rows = await queryD1<{ status: string; terms_accepted_at?: string | null }>(
    'SELECT status, terms_accepted_at FROM orders WHERE id = ?',
    [orderId]
  );
  const order = rows[0];
  if (!order) {
    return { allowed: false, statusCode: 404, error: 'Pesanan tidak ditemukan' };
  }
  if (!PROOF_ALLOWED_STATUSES.has(order.status)) {
    return {
      allowed: false,
      statusCode: 400,
      error: `Pesanan dengan status "${order.status}" tidak dapat mengunggah bukti bayar`,
    };
  }
  if (options.requireTermsAccepted && !order.terms_accepted_at && !options.hasTermsAccepted) {
    return {
      allowed: false,
      statusCode: 400,
      error: 'Anda harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi sebelum mengunggah bukti bayar.',
    };
  }
  return { allowed: true };
}

/**
 * #8 audit alur pembeli 2026-11-13: pembeli order `expired` yang mengunggah
 * bukti bayar kemungkinan besar SUDAH transfer. Penolakan dini (slug/nominal
 * dipakai order lain) tanpa alert = owner tidak pernah tahu ada uang masuk
 * yang harus di-refund manual — dulu baru ketahuan saat pembeli mengeluh.
 * Best-effort: `sendTelegramMessage` tidak pernah melempar.
 */
async function alertLateProofConflict(
  env: { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_ADMIN_CHAT_ID?: string },
  order: OrderRecord,
  reason: string
): Promise<void> {
  const waUrl = buildWhatsAppLink(order.buyer_whatsapp);
  const waLink = waUrl ? `\nWA pembeli: ${waUrl}` : '';
  await sendTelegramMessage(
    env,
    `🚨 <b>BUTUH REFUND MANUAL — BUKTI BAYAR ORDER EXPIRED DITOLAK</b>\n\n` +
      `Alasan: ${escapeTelegramHtml(reason)}\n` +
      `ID: <code>${escapeTelegramHtml(order.id)}</code>\n` +
      `Slug: <code>${escapeTelegramHtml(order.desired_slug)}</code>\n` +
      `Pembeli: ${escapeTelegramHtml(order.buyer_name)}\n` +
      `Email: ${escapeTelegramHtml(order.buyer_email)}${waLink}\n\n` +
      `Pembeli kemungkinan sudah transfer (punya bukti bayar) tapi order ini tidak bisa diproses — ` +
      `hubungi pembeli dan atur pengembalian dana.`
  );
}

export async function uploadPaymentProof(
  orderId: string,
  proofUrl: string,
  env: { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_ADMIN_CHAT_ID?: string; APP_BASE_URL?: string } = {},
  options: { termsAcceptedAt?: string | null; requireTermsAccepted?: boolean } = {}
): Promise<{ success: boolean; error?: string }> {
  const normalizedProofUrl = normalizePaymentProofUrl(proofUrl);
  if (!normalizedProofUrl) {
    return { success: false, error: 'URL bukti pembayaran harus berupa link http/https yang valid.' };
  }

  const rows = await queryD1<OrderRecord>('SELECT * FROM orders WHERE id = ?', [orderId]);
  const order = rows[0];

  if (!order) {
    return { success: false, error: 'Pesanan tidak ditemukan' };
  }

  if (!PROOF_ALLOWED_STATUSES.has(order.status)) {
    return { success: false, error: `Pesanan dengan status "${order.status}" tidak dapat mengunggah bukti bayar` };
  }

  if (options.requireTermsAccepted && !order.terms_accepted_at && !options.termsAcceptedAt) {
    return {
      success: false,
      error: 'Anda harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi sebelum mengunggah bukti bayar.',
    };
  }

  const updatedAt = new Date().toISOString();
  const isLatePayment = order.status === 'expired';
  const wasWaitingVerification = order.status === 'waiting_verification';
  // H4: hanya kirim notifikasi Telegram bila bukti benar-benar BERUBAH.
  // Re-submit bukti yang sama (mis. double-click / refresh) tidak boleh spam.
  const previousProofUrl = typeof order.payment_proof_url === 'string' ? order.payment_proof_url.trim() : '';
  const isSameProof = wasWaitingVerification && previousProofUrl === normalizedProofUrl;
  // L2: order late-payment diberi jendela verifikasi baru 24 jam (konsistensi data).
  const lateExpiresAt = new Date(new Date(updatedAt).getTime() + 24 * 60 * 60 * 1000).toISOString();

  if (isLatePayment) {
    const amountConflicts = await queryD1<{ id: string }>(
      `SELECT id FROM orders
       WHERE id != ?
         AND amount = ?
         AND (
           status IN (?, ?)
           OR (status = ? AND datetime(expires_at) > datetime('now'))
         )
       LIMIT 1`,
      [
        orderId,
        order.amount,
        ACTIVE_PAYMENT_STATUSES[1],
        ACTIVE_PAYMENT_STATUSES[2],
        ACTIVE_PAYMENT_STATUSES[0],
      ]
    );

    if (amountConflicts.length > 0) {
      // Pembeli dengan bukti bayar = kemungkinan besar sudah transfer —
      // owner WAJIB diberi tahu agar refund tidak bergantung pada pembeli.
      await alertLateProofConflict(env, order, 'Nominal sudah dipakai order aktif lain.');
      return {
        success: false,
        error: 'Order sudah kedaluwarsa dan nominalnya sudah dipakai order lain. Hubungi admin lewat tombol Bantuan WhatsApp di halaman ini — dana Anda akan dikembalikan.',
      };
    }

    // Late payment: slug may have been released and taken by another order/site.
    // Reject early instead of letting activation fail after the buyer has paid.
    const slugAvailable = await isSlugAvailable(order.desired_slug);
    if (!slugAvailable) {
      await alertLateProofConflict(env, order, 'Slug sudah dipakai order/site lain.');
      return {
        success: false,
        error: 'Order sudah kedaluwarsa dan slug-nya sudah dipakai order/site lain. Hubungi admin lewat tombol Bantuan WhatsApp di halaman ini — dana Anda akan dikembalikan.',
      };
    }
  }

  let updatedProofRows: Array<{ status: string }> = [];
  try {
    // SECURITY FIX (audit 2026-09-29): re-upload dari status
    // `waiting_verification` TIDAK me-reset `updated_at`, sehingga timer
    // auto-cancel 7 hari tetap dihitung dari bukti pertama — upload ulang
    // berulang tidak lagi bisa mengunci slug & nominal unik tanpa bayar.
    // First upload (pending_payment) dan late payment (expired) tetap
    // memulai jendela 7 hari baru.
    //
    // Guard status ATOMIK (audit 2026-10-08, temuan #4): WHERE ikut mengecek
    // status yang diizinkan supaya order yang keburu diaktifkan/dibatalkan di
    // antara pembacaan awal dan UPDATE ini tidak tertimpa kembali menjadi
    // `waiting_verification` (dulu bisa membalik status order aktif + saldo).
    updatedProofRows = await queryD1<{ status: string }>(
      `UPDATE orders
       SET payment_proof_url = ?,
           status = 'waiting_verification',
           expires_at = CASE WHEN ? THEN ? ELSE expires_at END,
           updated_at = CASE WHEN ? THEN updated_at ELSE ? END,
           terms_accepted_at = COALESCE(terms_accepted_at, ?)
       WHERE id = ?
         AND status IN ('pending_payment', 'waiting_verification', 'expired')
       RETURNING status`,
      [
        normalizedProofUrl,
        isLatePayment ? 1 : 0,
        lateExpiresAt,
        wasWaitingVerification ? 1 : 0,
        updatedAt,
        options.termsAcceptedAt ?? null,
        orderId,
      ]
    );
  } catch (err) {
    if (isUniqueConstraintError(err, 'amount')) {
      // Bisa kena juga oleh late payment yang kalah balapan sejak cek awal —
      // beri alert yang sama (best-effort) bila ini order expired.
      if (isLatePayment) {
        await alertLateProofConflict(env, order, 'Nominal bentrok order aktif lain (bentrok index saat update).');
      }
      return {
        success: false,
        error: 'Nominal pembayaran bentrok dengan order aktif lain. Hubungi admin untuk verifikasi manual.',
      };
    }
    if (isUniqueConstraintError(err, 'desired_slug')) {
      if (isLatePayment) {
        await alertLateProofConflict(env, order, 'Slug dipakai order/site lain (bentrok index saat update).');
      }
      return {
        success: false,
        error: 'Slug pesanan ini sudah dipakai order/site lain. Hubungi admin untuk verifikasi manual.',
      };
    }
    throw err;
  }

  if (updatedProofRows.length === 0) {
    // Status berubah di antara pembacaan awal dan UPDATE (mis. order baru saja
    // diaktifkan/dibatalkan proses lain) — jangan menulis di atas status baru.
    const freshRows = await queryD1<{ status: string }>(
      'SELECT status FROM orders WHERE id = ?',
      [orderId]
    );
    const freshStatus = freshRows[0]?.status || 'tidak ditemukan';
    return {
      success: false,
      error: `Pesanan tidak bisa menerima bukti bayar — statusnya berubah menjadi "${freshStatus}" saat diproses. Muat ulang halaman untuk melihat status terbaru.`,
    };
  }

  // PM3 (F5, audit 2026-11-21): order expired sudah melepas reservasi kuota
  // kupon saat sweep — bukti bayar late harus me-reserve ulang supaya
  // `redeemed_count` tidak undercount. INSERT OR IGNORE idempoten (order
  // non-expired yang masih punya baris redemption tidak terpengaruh).
  let couponQuotaExceeded = false;
  if (isLatePayment && order.coupon_code) {
    const coupon = await getCouponByCode(order.coupon_code);
    if (coupon) {
      const reserved = await reserveCouponRedemption(coupon, {
        orderId,
        buyerEmail: order.buyer_email,
        discount: Number(order.discount_total || 0),
      }).catch(() => false);
      if (!reserved) {
        couponQuotaExceeded = true;
        console.warn(
          `[uploadPaymentProof] Kupon ${order.coupon_code} order ${orderId} tidak bisa direservasi ulang (kuota sedang penuh).`
        );
      }
    }
  }

  // PM8 (audit 2026-12-10): bukti lama di R2 tidak pernah dihapus saat
  // diganti — objek PII menumpuk. Hapus objek lama (best-effort) bila URL
  // baru berbeda dan lama menunjuk objek kita di prefix `orders/`.
  if (previousProofUrl && previousProofUrl !== normalizedProofUrl) {
    const oldKey = extractStoragePath(previousProofUrl);
    if (oldKey && oldKey.startsWith('orders/')) {
      deleteFromR2(oldKey).catch((err) =>
        console.warn(`[uploadPaymentProof] Gagal hapus bukti lama ${oldKey}:`, err)
      );
    }
  }

  if (!isSameProof) {
    // Notify Telegram Admin with Activation Button & Manual Verification Notice.
    // Header dibedakan: bukti baru, bukti update, atau late/expired.
    const headerTitle = wasWaitingVerification
      ? '🔄 <b>BUKTI BAYAR DIUPDATE (pengganti bukti lama)</b>'
      : isLatePayment
      ? '💳 <b>BUKTI BAYAR DIUNGGAH (LATE / EXPIRED)</b>'
      : '💳 <b>BUKTI BAYAR DIUNGGAH</b>';
    const isInternalProof =
      normalizedProofUrl.startsWith('/r2/orders/') ||
      normalizedProofUrl.includes(`/orders/${order.id}/`);
    const appBaseUrl = (env.APP_BASE_URL || getPublicBaseUrl()).replace(/\/+$/, '');
    const telegramProofUrl = isInternalProof
      ? `${appBaseUrl}/api/billing/orders/${order.id}/proof`
      : normalizedProofUrl;
    const proofDomain = (() => {
      try {
        return new URL(telegramProofUrl).hostname;
      } catch {
        return '?';
      }
    })();
    const hasTelegram =
      Boolean(env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN) &&
      Boolean(env.TELEGRAM_ADMIN_CHAT_ID || process.env.TELEGRAM_ADMIN_CHAT_ID);
    const orderItems = hasTelegram ? await getOrderItems(order.id).catch(() => []) : [];
    const templateLabel =
      orderItems.length > 0
        ? orderItems
            .map((item) => item.template_name || formatTemplateName(item.template_id))
            .join(' + ')
        : formatTemplateName(order.template_id);
    const couponQuotaNote = couponQuotaExceeded
      ? '\n⚠️ Kupon melewati kuota — harga diskon tetap dihormati, tidak perlu refund'
      : '';
    const tgMsg = `${headerTitle}\n\n` +
      `ID: <code>${escapeTelegramHtml(order.id)}</code>\n` +
      `Template: <b>${escapeTelegramHtml(templateLabel)}</b>\n` +
      `Slug: <code>${escapeTelegramHtml(order.desired_slug)}</code>\n` +
      `Buyer: ${escapeTelegramHtml(order.buyer_name)}\n` +
      `WA: ${escapeTelegramHtml(order.buyer_whatsapp)}\n` +
      `Nominal dicek: <b>Rp ${Number(order.amount || 0).toLocaleString('id-ID')}</b>\n` +
      `Bukti Bayar: <a href="${escapeTelegramHtml(telegramProofUrl)}">Lihat Gambar</a> (domain: <code>${escapeTelegramHtml(proofDomain)}</code>)${couponQuotaNote}\n\n` +
      `⚠️ <b>PENTING:</b> Mohon cek & pastikan mutasi saldo m-Banking / QRIS Anda secara manual SEBELUM menekan tombol di bawah.\n` +
      `🔒 Link bukti berasal dari pembeli — verifikasi keaslian alamat & gambar sebelum mengklik (hindari tautan mencurigakan).`;

    const replyMarkup = {
      inline_keyboard: [
        [
          {
            text: '✅ Verifikasi & Aktifkan',
            callback_data: `activate_${order.id}`
          },
          {
            text: '❌ Batalkan Order',
            callback_data: `cancel_${order.id}`
          }
        ]
      ]
    };

    await sendTelegramMessage(env, tgMsg, replyMarkup);
  }

  // Email "sedang dicek" juga harus terkirim jika pembeli hanya unggah bukti
  // (tanpa deteksi QRIS). Skip jika QRIS sudah mengabari, atau ini unggah ulang.
  const alreadyNotifiedByQris = Boolean(
    typeof order.qris_detected_at === 'string' && order.qris_detected_at.trim()
  );
  if (!wasWaitingVerification && !alreadyNotifiedByQris) {
    await notifyBuyer('waiting_verification', order, { qrisDetected: false }).catch((err) =>
      console.error(`[uploadPaymentProof] Buyer notification failed for ${orderId}:`, err)
    );
  }

  return { success: true };
}

/**
 * Tiket kerja "kasir → bengkel".
 *
 * Order sudah `activated` berarti pembayaran sudah masuk, jadi pekerjaan
 * berikutnya di tangan owner (di luar sistem): siapkan alias email klien
 * (`cf-<slug>@makeitbetter.my.id` via Cloudflare Email Routing, tanpa Gmail
 * baru), akun Cloudflare, provisioning lewat PENGELOLA_KLIEN.bat, deploy,
 * lalu serah-terima. Tiket ini dikirim ke chat Telegram admin sebagai
 * pengingat langkah kerja. Best-effort: kegagalan kirim tidak boleh
 * memengaruhi hasil aktivasi.
 */
async function sendWorkshopTicket(order: OrderRecord): Promise<void> {
  const steps = [
    '1. Siapkan alias email klien cf-<slug>@makeitbetter.my.id via Cloudflare Email Routing (tanpa Gmail baru).',
    '2. Buat akun Cloudflare klien memakai alias itu (Account ID + API Token izin D1, R2, Workers (Edit)).',
    '3. Jalankan PENGELOLA_KLIEN.bat → menu [1] Pendaftaran Klien Baru.',
    '4. Deploy lewat portal yang sama → alamat asli (https://<slug>.<subdomain-akun>.workers.dev) tercatat otomatis ke order.',
    '5. Kirim akses ke klien (URL + login /workspace).',
    '6. Simpan datanya di arsip-klien/.',
  ];

  const text =
    `🔧 <b>TIKET KERJA — ORDER AKTIF</b>\n\n` +
    `ID: <code>${escapeTelegramHtml(order.id)}</code>\n` +
    `Slug: <code>${escapeTelegramHtml(order.desired_slug)}</code>\n` +
    `Pembeli: ${escapeTelegramHtml(order.buyer_name)}\n` +
    `WA: ${escapeTelegramHtml(order.buyer_whatsapp)}\n` +
    `Email: ${escapeTelegramHtml(order.buyer_email)}\n` +
    `Alamat final: ditentukan subdomain akun Cloudflare klien — tercatat otomatis setelah deploy.\n\n` +
    `☑️ <b>Langkah bengkel:</b>\n` +
    steps.map((step) => `   ${escapeTelegramHtml(step)}`).join('\n') +
    `\n\n📖 Panduan lengkap: docs/operations/BENGKEL_HANDOFF.md`;

  await sendTelegramMessage({}, text);
}

// ---------------------------------------------------------------------------
// Activate Order
// ---------------------------------------------------------------------------

export async function activateOrder(
  orderId: string,
  options: { allowExpired?: boolean; proofUrl?: string } = {}
): Promise<{ success: boolean; message: string; siteId?: string }> {
  const { allowExpired = false, proofUrl } = options;
  const now = new Date().toISOString();

  const testGuardRows = await queryD1<{ is_test?: number | null }>(
    'SELECT is_test FROM orders WHERE id = ?',
    [orderId]
  );
  if (isTestOrderFlag(testGuardRows[0]?.is_test)) {
    return { success: false, message: TEST_ORDER_REFUSE_ACTIVATE };
  }

  if (allowExpired) {
    // Jalur "Aktivasi Late" (admin sudah cek mutasi manual di m-Banking/QRIS):
    // order expired dipindah ke antrean verifikasi; bukti URL opsional
    // (admin bisa tempel link screenshot dari WhatsApp pembeli).
    //
    // PM1 (audit 2026-12-10): transisi expired → waiting_verification masuk
    // kembali ke partial unique index nominal/slug yang slot-nya sudah
    // dilepas saat expired. Tanpa guard, bentrok = UNIQUE violation mentah →
    // 500 (route admin & webhook Telegram). Pola guard + catch sama dengan
    // uploadPaymentProof jalur late.
    try {
      const conflictRows = await queryD1<{ id: string }>(
        `SELECT id FROM orders
          WHERE id != ?
            AND (
              (amount = (SELECT amount FROM orders WHERE id = ?) AND status IN (?, ?, ?))
              OR (
                desired_slug IS NOT NULL
                AND LOWER(desired_slug) = LOWER((SELECT desired_slug FROM orders WHERE id = ?))
                AND (status IN (?, ?, ?) OR status = 'activated')
              )
            )
          LIMIT 1`,
        [
          orderId,
          orderId,
          ACTIVE_PAYMENT_STATUSES[0],
          ACTIVE_PAYMENT_STATUSES[1],
          ACTIVE_PAYMENT_STATUSES[2],
          orderId,
          ACTIVE_PAYMENT_STATUSES[0],
          ACTIVE_PAYMENT_STATUSES[1],
          ACTIVE_PAYMENT_STATUSES[2],
        ]
      );
      if (conflictRows.length > 0) {
        return {
          success: false,
          message:
            'Nominal atau slug order ini sudah dipakai order aktif lain. Lakukan verifikasi manual (perbaiki data atau refund pembeli).',
        };
      }

      const normalizedProof = proofUrl ? normalizePaymentProofUrl(proofUrl) : null;
      await queryD1(
        `UPDATE orders
         SET status = 'waiting_verification',
             payment_proof_url = CASE WHEN ? IS NOT NULL THEN ? ELSE payment_proof_url END,
             updated_at = ?
         WHERE id = ? AND status = 'expired'`,
        [normalizedProof, normalizedProof, now, orderId]
      );
      // Bila status sudah berubah proses lain, UPDATE di atas tidak match —
      // alur kunci di bawah membaca status aktual dan memberi pesan yang benar.
    } catch (err) {
      if (isUniqueConstraintError(err, 'amount')) {
        return {
          success: false,
          message: 'Nominal order ini sudah dipakai order aktif lain. Verifikasi manual.',
        };
      }
      if (isUniqueConstraintError(err, 'desired_slug')) {
        return {
          success: false,
          message: 'Slug order ini sudah dipakai order/site lain. Verifikasi manual.',
        };
      }
      throw err;
    }
  }

  const lockedOrders = await queryD1<OrderRecord>(
    `UPDATE orders
     SET status = 'activating', updated_at = ?
     WHERE id = ?
       AND status = 'waiting_verification'
       AND (
         ? = 1
         OR (payment_proof_url IS NOT NULL AND TRIM(payment_proof_url) != '')
         OR (qris_detected_at IS NOT NULL AND TRIM(qris_detected_at) != '')
       )
       AND COALESCE(is_test, 0) = 0
     RETURNING *`,
    [now, orderId, allowExpired ? 1 : 0]
  );

  if (lockedOrders.length === 0) {
    const existingRows = await queryD1<{
      status: string;
      payment_proof_url?: string | null;
      qris_detected_at?: string | null;
      is_test?: number | null;
    }>(
      'SELECT status, payment_proof_url, qris_detected_at, is_test FROM orders WHERE id = ?',
      [orderId]
    );
    const existing = existingRows[0];

    if (isTestOrderFlag(existing?.is_test)) {
      return { success: false, message: TEST_ORDER_REFUSE_ACTIVATE };
    }
    if (existing?.status === 'activated') {
      return { success: true, message: 'Order ini sudah diaktifkan sebelumnya.' };
    }
    if (existing?.status === 'activating') {
      return { success: false, message: 'Order sedang dalam proses aktivasi lain.' };
    }
    if (existing?.status === 'pending_payment' || existing?.status === 'expired') {
      return {
        success: false,
        message: 'Order belum memiliki bukti bayar. Upload bukti pembayaran dulu sebelum aktivasi.',
      };
    }
    if (existing?.status === 'waiting_verification') {
      return {
        success: false,
        message: 'Bukti pembayaran atau deteksi QRIS belum tersedia. Upload bukti atau tunggu notifikasi merchant sebelum aktivasi.',
      };
    }
    return { success: false, message: `Gagal mengunci order (Status saat ini: ${existing?.status || 'tidak ditemukan'}).` };
  }

  const order = lockedOrders[0];
  // Label murni (keputusan owner 2026-10-07, Opsi A): id generatif TANPA
  // menanam baris ke tabel `sites`. Konsep multi-tenant `/{slug}` sudah dihapus;
  // kolom orders.site_id & audit_logs.site_id hanya penanda riwayat
  // (TEXT, tanpa foreign key — tidak ada yang mengecek keberadaan barisnya).
  let siteId: string;
  const actualSlug = order.desired_slug;

  // PM3 (F5, audit 2026-11-21): jalur late (allowExpired) — reservasi kuota
  // kupon sudah dilepas saat order expired, jadi harus di-reserve ulang
  // sebelum aktivasi. Idempoten (INSERT OR IGNORE) untuk order non-expired.
  if (order.coupon_code) {
    const coupon = await getCouponByCode(order.coupon_code);
    if (coupon) {
      const reserved = await reserveCouponRedemption(coupon, {
        orderId,
        buyerEmail: order.buyer_email,
        discount: Number(order.discount_total || 0),
      }).catch(() => false);
      if (!reserved) {
        console.warn(
          `[activateOrder] Kupon ${order.coupon_code} order ${orderId} tidak bisa direservasi ulang (kuota sedang penuh).`
        );
      }
    }
  }

  try {
    siteId = `site_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Update Order status to activated
    // SQL literal: pakai quote tunggal ('activated') — D1 menolak identifer
    // quoted double-quote bila SQLITE_DQS=0 (temuan audit 2026-09-29).
    // Guard `status = 'activating'` (audit 2026-10-08, temuan #4): kunci yang
    // baru diambil di atas harus masih berlaku — kalau status berubah di luar
    // proses ini, jangan menimpa; lempar agar masuk jalur rollback di bawah.
    const activatedRows = await queryD1<{ id: string }>(
      `UPDATE orders
       SET status = 'activated', site_id = ?, updated_at = ?
       WHERE id = ? AND status = 'activating'
       RETURNING id`,
      [siteId, now, orderId]
    );
    if (activatedRows.length === 0) {
      throw new Error(
        'Order berubah status di luar proses aktivasi (kemungkinan dibatalkan proses lain) — aktivasi dibatalkan.'
      );
    }

    // Log Audit Event (non-fatal: order sudah ter-commit 'activated', jangan rollback atau lewati email)
    try {
      await queryD1(
        `INSERT INTO audit_logs (id, site_id, action, entity_type, created_at)
         VALUES (?, ?, ?, 'order', ?)`,
        [`audit_${crypto.randomUUID()}`, siteId, 'ORDER_ACTIVATED', now]
      );
    } catch (auditErr) {
      console.error(`[activateOrder] Gagal menulis audit_logs untuk order ${orderId}:`, auditErr);
    }
  } catch (err) {
    // Rollback — batalkan penguncian order (status kembali gagal)
    console.error(`[activateOrder] Activation failed for order ${orderId}, rolling back:`, err);

    try {
      await queryD1(
        `UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'activating'`,
        [new Date().toISOString(), orderId]
      );
    } catch (rollbackErr) {
      console.error(`[activateOrder] Rollback also failed for order ${orderId}:`, rollbackErr);
    }

    return {
      success: false,
      message: `Aktivasi gagal: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }

  // Alamat final TIDAK bisa ditentukan dari sini: portal memakai subdomain akun
  // Cloudflare klien (`https://<slug>.<subdomain>.workers.dev`), bukan
  // `<slug>.workers.dev` polos. Jangan pernah menebak alamat yang belum ada —
  // alamat asli diisi portal ke `orders.site_url` setelah deploy sukses
  // (`scripts/onboarding/notify-online.ts`).

  // Email "pembayaran terverifikasi, website sedang disiapkan" ke pembeli.
  // Dibungkus try/catch: aktivasi sudah ter-commit ke D1 di atas, kegagalan
  // email tidak boleh menggagalkannya.
  try {
    await sendActivationEmail({
      to: order.buyer_email,
      orderId,
      buyerName: order.buyer_name,
      amount: order.amount,
    });
  } catch (err) {
    console.error(`[activateOrder] Activation email failed for order ${orderId}:`, err);
  }
  // Tiket kerja kasir → bengkel (lihat sendWorkshopTicket).
  await sendWorkshopTicket(order);

  const message = `Berhasil mengaktifkan pesanan ${order.id}. Menunggu deploy lewat portal (slug: ${actualSlug}).`;

  return { success: true, message, siteId };
}

// ---------------------------------------------------------------------------
// Cancel / Refund Order
// ---------------------------------------------------------------------------

/**
 * Hapus semua objek bukti bayar milik order di R2 (prefix `orders/{id}/`).
 * Best-effort: kegagalan cleanup tidak boleh menggagalkan pembatalan order.
 */
async function cleanupOrderProofObjects(orderId: string): Promise<void> {
  if (!isR2StorageConfigured()) return;
  try {
    const keys = await listR2ObjectKeys({ prefix: `orders/${orderId}/` });
    await Promise.all(keys.map((key) => deleteFromR2(key)));
  } catch (error) {
    console.warn('[OrderService] Gagal membersihkan bukti bayar di R2:', error);
  }
}

async function cleanupPaymentProofObjects(orderId: string): Promise<void> {
  if (!isR2StorageConfigured()) return;
  try {
    const keys = await listR2ObjectKeys({ prefix: `orders/${orderId}/` });
    const paymentKeys = keys.filter((key) => {
      const fileName = key.split('/').pop() || '';
      return !fileName.startsWith('refund_');
    });
    await Promise.all(paymentKeys.map((key) => deleteFromR2(key)));
  } catch (error) {
    console.warn('[OrderService] Gagal membersihkan bukti bayar setelah refund:', error);
  }
}

export async function cancelOrder(
  orderId: string,
  reason?: string
): Promise<{ success: boolean; message: string; order?: OrderRecord }> {
  const now = new Date().toISOString();

  const orders = await queryD1<OrderRecord>('SELECT * FROM orders WHERE id = ?', [orderId]);
  const order = orders[0];

  if (!order) {
    return { success: false, message: `Pesanan ${orderId} tidak ditemukan` };
  }

  if (order.status === 'canceled') {
    return {
      success: true,
      message: `Pesanan ${orderId} sudah dibatalkan sebelumnya.`,
      order,
    };
  }

  if (order.status === 'activated') {
    return {
      success: false,
      message: 'Order sudah aktif. Refund/penonaktifan site harus diproses lewat flow suspend atau downgrade terpisah.',
      order,
    };
  }

  if (order.status === 'activating') {
    return {
      success: false,
      message: 'Order sedang dalam proses aktivasi. Tunggu proses selesai sebelum mengambil tindakan lain.',
      order,
    };
  }

  const cancelReason = reason?.trim() || 'Dibatalkan oleh Admin';
  const holdProof = orderNeedsRefundHold(order);
  const refundRequired = holdProof ? 1 : 0;

  // Guard status ATOMIK + urutan yang benar (audit 2026-10-08, temuan #4):
  //   1. UPDATE dengan syarat status dulu — order yang keburu diaktifkan /
  //      sedang aktivasinya / sudah dibatalkan oleh proses lain TIDAK boleh
  //      ditimpa jadi `canceled` (dulu WHERE-nya kosong, TOCTOU).
  //   2. Bersihkan bukti bayar di R2 BARU SETELAH pembatalan terkonfirmasi —
  //      dulu file dihapus sebelum status dicek, jadi kalau pembatalan batal
  //      (race), file bukti hilang percuma (audit 2026-09-29 soal PII tetap
  //      berlaku, hanya urutannya yang diperbaiki).
  let canceledRows: OrderRecord[] = [];
  try {
    canceledRows = await queryD1<OrderRecord>(
      `UPDATE orders
       SET status = 'canceled',
           cancel_reason = ?,
           payment_proof_url = CASE WHEN ? = 1 THEN payment_proof_url ELSE NULL END,
           refund_required = ?,
           qris_detected_at = NULL,
           updated_at = ?
       WHERE id = ?
         AND status NOT IN ('activated', 'activating', 'canceled')
       RETURNING *`,
      [cancelReason, refundRequired, refundRequired, now, orderId]
    );
  } catch {
    // Fallback: kolom baru mungkin belum ada di DB lama — tetap batalkan,
    // TAPI guard statusnya tetap dipertahankan.
    canceledRows = await queryD1<OrderRecord>(
      `UPDATE orders
       SET status = 'canceled',
           payment_proof_url = CASE WHEN ? = 1 THEN payment_proof_url ELSE NULL END,
           updated_at = ?
       WHERE id = ?
         AND status NOT IN ('activated', 'activating', 'canceled')
       RETURNING *`,
      [refundRequired, now, orderId]
    );
  }

  const updatedOrder = canceledRows[0];
  if (!updatedOrder) {
    const freshRows = await queryD1<OrderRecord>('SELECT * FROM orders WHERE id = ?', [orderId]);
    const fresh = freshRows[0];
    if (fresh?.status === 'canceled') {
      return {
        success: true,
        message: `Pesanan ${orderId} sudah dibatalkan sebelumnya.`,
        order: fresh,
      };
    }
    return {
      success: false,
      message: `Pesanan ${orderId} tidak bisa dibatalkan — statusnya berubah menjadi "${fresh?.status || 'tidak ditemukan'}" saat diproses.`,
      order: fresh,
    };
  }

  // Bukti bayar hanya dihapus jika tidak ada jejak pembayaran. Jika refund
  // masih perlu, file ditahan sampai owner mengunggah bukti transfer balik.
  if (!holdProof) {
    await cleanupOrderProofObjects(orderId);
  }

  if (holdProof) {
    if (Number(order.is_test) !== 1 && order.buyer_email) {
      const checkoutUrl = `${getPublicBaseUrl()}/checkout`;
      sendOrderCanceledEmail({
        to: order.buyer_email,
        orderId,
        buyerName: order.buyer_name,
        desiredSlug: order.desired_slug,
        checkoutUrl,
        refundPending: true,
      }).catch((err) => console.error(`[cancelOrder] Canceled email failed for ${orderId}:`, err));
    }
  } else {
    notifyBuyer('canceled', order).catch((err) =>
      console.error(`[cancelOrder] Canceled notification failed for ${orderId}:`, err)
    );
  }

  // Lepas reservasi kupon agar kuota bisa dipakai pembeli lain (v1.3.93).
  await releaseCouponRedemption(orderId).catch((err) =>
    console.error(`[cancelOrder] Gagal lepas kupon order ${orderId}:`, err)
  );

  await logActivity('billing.order_cancel', {
    category: 'billing',
    orderId,
    reason: cancelReason,
  });

  return {
    success: true,
    message: holdProof
      ? `Pesanan ${orderId} telah dibatalkan. Bukti bayar ditahan sampai refund selesai.`
      : `Pesanan ${orderId} telah dibatalkan dan data sensitif dibersihkan.`,
    order: updatedOrder,
  };
}

export async function saveRefundProof(
  orderId: string,
  proofUrl: string
): Promise<{ success: boolean; message: string; order?: OrderRecord }> {
  const now = new Date().toISOString();
  const rows = await queryD1<OrderRecord>('SELECT * FROM orders WHERE id = ?', [orderId]);
  const order = rows[0];

  if (!order) {
    return { success: false, message: `Pesanan ${orderId} tidak ditemukan` };
  }
  if (order.status !== 'canceled') {
    return { success: false, message: 'Bukti refund hanya untuk order yang sudah dibatalkan.', order };
  }
  if (Number(order.refund_required) !== 1) {
    return { success: false, message: 'Order ini tidak memerlukan refund.', order };
  }
  // Klaim atomik refund pertama: dua request bersamaan tidak boleh sama-sama
  // menganggap dirinya yang pertama lalu mengirim email dobel.
  const firstRefund = await queryD1<OrderRecord>(
    `UPDATE orders
     SET refund_proof_url = ?,
         refunded_at = ?,
         updated_at = ?
     WHERE id = ?
       AND status = 'canceled'
       AND COALESCE(refund_required, 0) = 1
       AND (refunded_at IS NULL OR TRIM(refunded_at) = '')
     RETURNING *`,
    [proofUrl, now, now, orderId]
  );

  let updated = firstRefund;
  const isFirstRefund = firstRefund.length > 0;
  if (!isFirstRefund) {
    updated = await queryD1<OrderRecord>(
      `UPDATE orders
       SET refund_proof_url = ?,
           updated_at = ?
       WHERE id = ?
         AND status = 'canceled'
         AND COALESCE(refund_required, 0) = 1
       RETURNING *`,
      [proofUrl, now, orderId]
    );
  }

  if (!updated[0]) {
    return { success: false, message: 'Gagal menyimpan bukti refund.', order };
  }

  await cleanupPaymentProofObjects(orderId);
  const cleaned = await queryD1<OrderRecord>(
    `UPDATE orders
     SET payment_proof_url = NULL,
         updated_at = ?
     WHERE id = ?
     RETURNING *`,
    [now, orderId]
  );

  await logActivity('billing.order_refund_proof', {
    category: 'billing',
    orderId,
  });

  const refundedOrder = cleaned[0] || updated[0];
  if (isFirstRefund) {
    await notifyBuyer('refunded', refundedOrder).catch((err) =>
      console.error(`[saveRefundProof] Refund notification failed for ${orderId}:`, err)
    );
  }

  return {
    success: true,
    message: `Bukti refund ${orderId} tersimpan.`,
    order: refundedOrder,
  };
}

// ---------------------------------------------------------------------------
// Reopen Order (audit business flow 2026-10-06)
// ---------------------------------------------------------------------------

/**
 * Buka kembali order berstatus `canceled` (pembatalan otomatis 7 hari / admin)
 * atau `failed` (aktivasi gagal) → kembali ke antrean verifikasi.
 *
 * Tanpa jalur ini kedua status adalah jalan buntu: order tak bisa diaktifkan
 * lagi padahal uang bisa saja sudah masuk. Dipakai lewat tombol Telegram
 * (`reopen_{id}`) dan `POST /api/admin/orders` (action `reopen`).
 *
 * Catatan: bukti bayar lama dihapus saat pembatalan (keputusan audit keamanan
 * 2026-09-29), jadi setelah order dibuka kembali pembeli perlu upload ulang
 * bukti sebelum aktivasi.
 */
export async function reopenOrder(
  orderId: string
): Promise<{ success: boolean; message: string; order?: OrderRecord }> {
  const now = new Date().toISOString();

  const rows = await queryD1<OrderRecord>('SELECT * FROM orders WHERE id = ?', [orderId]);
  const order = rows[0];

  if (!order) {
    return { success: false, message: `Pesanan ${orderId} tidak ditemukan` };
  }

  if (order.status !== 'canceled' && order.status !== 'failed') {
    return {
      success: false,
      message: `Hanya order berstatus canceled atau failed yang bisa dibuka kembali. Status saat ini: ${order.status}.`,
    };
  }

  if (order.refunded_at?.trim()) {
    return {
      success: false,
      message: 'Order ini sudah ditandai refund selesai. Jangan dibuka kembali.',
      order,
    };
  }

  // Guard slug (audit alur bisnis 2026-11-13): selama order batal/gagal,
  // slug-nya bisa saja sudah dijual ke order lain (slug boleh dipakai ulang
  // setelah cancel). Reopen tidak boleh membuat dua order aktif memegang slug
  // yang sama — index partial idx_orders_desired_slug_active hanya menjaga
  // INSERT baru, bukan UPDATE status ini.
  const slugLower = order.desired_slug?.trim().toLowerCase();
  if (slugLower) {
    const conflict = await queryD1<{ id: string }>(
      `SELECT id FROM orders
        WHERE id != ? AND LOWER(desired_slug) = ?
          AND (
            status IN ('waiting_verification', 'activating', 'activated')
            OR (status = 'pending_payment' AND datetime(expires_at) > datetime('now'))
          )
        LIMIT 1`,
      [orderId, slugLower]
    );
    if (conflict.length > 0) {
      return {
        success: false,
        message: `Slug "${order.desired_slug}" kini dipakai order lain (${conflict[0].id}). Slug tidak bisa dikunci ulang untuk order ini.`,
      };
    }
  }

  // Guard amount (audit 2026-11-21 F3): selama order batal/gagal, nominal uniknya
  // bisa saja sudah dipakai order aktif lain. Menghindari tabrakan index
  // idx_orders_amount_active saat status diubah kembali menjadi waiting_verification.
  if (order.amount) {
    const amountConflict = await queryD1<{ id: string }>(
      `SELECT id FROM orders
        WHERE id != ? AND amount = ?
          AND (
            status IN ('waiting_verification', 'activating')
            OR (status = 'pending_payment' AND datetime(expires_at) > datetime('now'))
          )
        LIMIT 1`,
      [orderId, order.amount]
    );
    if (amountConflict.length > 0) {
      return {
        success: false,
        message: `Nominal tagihan Rp${Number(order.amount).toLocaleString('id-ID')} sedang dipakai order aktif lain (${amountConflict[0].id}). Selesaikan atau batalkan order tersebut terlebih dahulu.`,
      };
    }
  }

  let updated: OrderRecord[] = [];
  try {
    updated = await queryD1<OrderRecord>(
      `UPDATE orders
       SET status = 'waiting_verification',
           cancel_reason = NULL,
           refund_required = 0,
           qris_detected_at = NULL,
           updated_at = ?
       WHERE id = ? AND status IN ('canceled', 'failed')
         AND (refunded_at IS NULL OR refunded_at = '')
       RETURNING *`,
      [now, orderId]
    );
  } catch (err: unknown) {
    // PM5 (residu F3, audit 2026-12-10): jendela race antara guard slug di atas
    // dan UPDATE di sini bisa kena UNIQUE desired_slug (checkout baru merebut
    // slug) — dulu dilempar mentah → 500. Tangani keduanya dengan pesan ramah.
    if (isUniqueConstraintError(err, 'amount')) {
      return {
        success: false,
        message: `Nominal tagihan order ini sedang dipakai order aktif lain. Hubungi admin untuk verifikasi manual.`,
      };
    }
    if (isUniqueConstraintError(err, 'desired_slug')) {
      return {
        success: false,
        message: 'Slug order ini sudah dipakai order/site lain. Hubungi admin untuk verifikasi manual.',
      };
    }
    throw err;
  }

  const reopened = updated[0];
  if (!reopened) {
    return { success: false, message: `Status order ${orderId} berubah saat diproses. Coba lagi.` };
  }

  // Kupon: cancel melepas reservasi kuota (DELETE), jadi order yang dibuka
  // kembali harus me-reserve ulang. Bila kuota sudah penuh, order TETAP dibuka
  // (uangnya sudah masuk) — cukup dicatat untuk audit, jangan gagalkan reopen.
  if (reopened.coupon_code) {
    const coupon = await getCouponByCode(reopened.coupon_code);
    if (coupon) {
      const reserved = await reserveCouponRedemption(coupon, {
        orderId,
        buyerEmail: reopened.buyer_email,
        discount: Number(reopened.discount_total || 0),
      }).catch(() => false);
      if (!reserved) {
        console.warn(
          `[reopenOrder] Kupon ${reopened.coupon_code} order ${orderId} tidak bisa direservasi ulang (kuota sedang penuh).`
        );
      }
    }
  }

  await logActivity('billing.order_reopen', {
    category: 'billing',
    orderId,
    fromStatus: order.status,
  });

  const needsNewProof = !order.payment_proof_url?.trim();
  await notifyBuyer('reopened', reopened, { needsNewProof }).catch((err) =>
    console.error(`[reopenOrder] Reopen notification failed for ${orderId}:`, err)
  );
  return {
    success: true,
    message: needsNewProof
      ? `Order ${orderId} dibuka kembali ke antrean verifikasi. Bukti bayar lama sudah dihapus — minta pembeli upload ulang bukti sebelum aktivasi.`
      : `Order ${orderId} dibuka kembali ke antrean verifikasi dan siap diaktifkan.`,
    order: reopened,
  };
}

export async function getAdminOrders(
  filters?: {
    search?: string;
    status?: string;
  },
  pagination?: { page?: number; limit?: number }
): Promise<{ orders: OrderRecord[]; page: number; limit: number; hasMore: boolean; total: number }> {
  const page = Math.max(1, pagination?.page || 1);
  const limit = Math.min(100, Math.max(1, pagination?.limit || 50));
  const offset = (page - 1) * limit;

  let sql = 'SELECT * FROM orders';
  const countSql = 'SELECT COUNT(*) AS total FROM orders';
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (filters?.status === 'refund_pending') {
    conditions.push(
      "COALESCE(refund_required, 0) = 1 AND (refunded_at IS NULL OR refunded_at = '')"
    );
  } else if (filters?.status && filters.status !== 'all') {
    conditions.push('status = ?');
    params.push(filters.status);
  }

  if (filters?.search && filters.search.trim()) {
    const raw = filters.search.trim().toLowerCase();
    const q = `%${raw}%`;
    const searchParts = [
      'LOWER(id) LIKE ?',
      'LOWER(buyer_name) LIKE ?',
      'LOWER(buyer_email) LIKE ?',
      'LOWER(buyer_whatsapp) LIKE ?',
      'LOWER(desired_slug) LIKE ?',
    ];
    params.push(q, q, q, q, q);
    if (raw.includes('refund')) {
      searchParts.push('COALESCE(refund_required, 0) = 1');
    }
    conditions.push(`(${searchParts.join(' OR ')})`);
  }

  const where = conditions.length > 0 ? ' WHERE ' + conditions.join(' AND ') : '';

  const countRows = await queryD1<{ total: number }>(countSql + where, params);
  const total = Number(countRows?.[0]?.total || 0);

  sql += where + ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  const orders = await queryD1<OrderRecord>(sql, [...params, limit, offset]);

  if (orders.length > 0) {
    const placeholders = orders.map(() => '?').join(', ');
    let itemRows: Array<{
      order_id: string;
      template_id: string;
      template_name: string | null;
      list_price: number;
      discount_amount: number;
      final_price: number;
    }> | null = null;
    try {
      itemRows = await queryD1<{
        order_id: string;
        template_id: string;
        template_name: string | null;
        list_price: number;
        discount_amount: number;
        final_price: number;
      }>(
        `SELECT order_id, template_id, template_name, list_price, discount_amount, final_price
           FROM order_items
          WHERE order_id IN (${placeholders})
          ORDER BY created_at ASC`,
        orders.map((o) => o.id)
      );
    } catch {
      itemRows = null;
    }

    if (Array.isArray(itemRows) && itemRows.length > 0) {
      const itemsByOrder = new Map<string, NonNullable<OrderRecord['items']>>();
      for (const row of itemRows) {
        const list = itemsByOrder.get(row.order_id) ?? [];
        list.push({
          template_id: row.template_id,
          template_name: row.template_name,
          list_price: Number(row.list_price || 0),
          discount_amount: Number(row.discount_amount || 0),
          final_price: Number(row.final_price || 0),
        });
        itemsByOrder.set(row.order_id, list);
      }
      for (const order of orders) {
        const orderItems = itemsByOrder.get(order.id);
        if (orderItems) order.items = orderItems;
      }
    }
  }

  return {
    orders,
    page,
    limit,
    hasMore: offset + orders.length < total,
    total,
  };
}
