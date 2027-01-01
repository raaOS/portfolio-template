/**
 * Notifikasi status order ke pembeli via email (Resend).
 *
 * Prinsip:
 * - Best-effort: kegagalan provider tidak pernah melempar ke pemanggil dan
 *   tidak boleh membatalkan perubahan status order yang sudah ter-commit.
 * - Hanya dipanggil setelah transisi status atomik berhasil; idempotensi
 *   mengikuti guard status di pemanggil (bukan antrean retry).
 * - Order tes QRIS (`is_test = 1`) tidak pernah dikirimi notifikasi pembeli.
 * - Email untuk event yang sudah punya email lama (aktivasi, kedaluwarsa,
 *   batal otomatis/dengan refund, website online) tetap dikirim helper lama;
 *   modul ini hanya untuk event yang belum punya email: pembayaran sedang
 *   dicek (deteksi QRIS atau unggah bukti pertama), batal manual tanpa jejak
 *   bayar, dibuka kembali, dan refund dicatat.
 */

import { DEFAULT_ORDER_EMAIL, DEFAULT_SUPPORT_EMAIL, getPublicBaseUrl } from '../constants';
import { cleanEnvVar } from '../utils/env';

export type BuyerNotificationEvent =
  | 'waiting_verification'
  | 'canceled'
  | 'reopened'
  | 'refunded';

export interface BuyerNotificationOrder {
  id: string;
  buyer_name: string;
  buyer_email?: string | null;
  desired_slug?: string | null;
  amount?: number | null;
  is_test?: number | null;
}

export interface BuyerNotificationOptions {
  /** waiting_verification: true jika dipicu deteksi QRIS, false jika unggah bukti. */
  qrisDetected?: boolean;
  /** canceled: ada jejak bayar, refund diproses manual. */
  refundPending?: boolean;
  /** reopened: bukti lama sudah dihapus, pembeli perlu unggah ulang. */
  needsNewProof?: boolean;
}

export interface DeliveryResult {
  sent: boolean;
  reason: string;
}

export interface BuyerNotificationResult {
  email: DeliveryResult;
}

interface NotificationEmailContent {
  subject: string;
  text: string;
  html: string;
  replyTo: string;
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buyerName(order: BuyerNotificationOrder): string {
  return (order.buyer_name || '').trim() || 'Pelanggan';
}

function formatRupiah(amount: number | null | undefined): string | null {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return null;
  return `Rp ${value.toLocaleString('id-ID')}`;
}

function legalBase(): string {
  return getPublicBaseUrl().replace(/\/+$/, '');
}

function legalFooterHtml(base: string): string {
  return `<p style="font-size:11px;color:#94a3b8;margin:12px 0 0">Make it Better Studio — <a href="${base}/syarat-ketentuan" style="color:#64748b;text-decoration:underline">Syarat &amp; Ketentuan</a> · <a href="${base}/kebijakan-privasi" style="color:#64748b;text-decoration:underline">Kebijakan Privasi</a></p>`;
}

function isTestOrder(order: BuyerNotificationOrder): boolean {
  return Number(order.is_test) === 1;
}

export async function sendResendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo: string;
}): Promise<DeliveryResult> {
  const to = params.to.trim();
  if (!to) return { sent: false, reason: 'email pembeli kosong' };

  const provider = (cleanEnvVar('NOTIFICATION_PROVIDER') || '').toLowerCase();
  if (provider !== 'resend') {
    return { sent: false, reason: 'NOTIFICATION_PROVIDER bukan resend' };
  }

  const apiKey = cleanEnvVar('NOTIFICATION_API_KEY');
  const from = cleanEnvVar('NOTIFICATION_DEFAULT_FROM');
  if (!apiKey || !from) {
    return { sent: false, reason: 'NOTIFICATION_API_KEY/DEFAULT_FROM kosong' };
  }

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
        reply_to: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `Resend menolak (HTTP ${res.status})` };
    }
    return { sent: true, reason: 'ok' };
  } catch (err) {
    console.error('[buyerNotification] Email gagal:', err);
    return { sent: false, reason: (err as Error).message };
  }
}

// ---------------------------------------------------------------------------
// Email templates for events without an existing email
// ---------------------------------------------------------------------------

function buildWaitingEmail(
  order: BuyerNotificationOrder,
  options: BuyerNotificationOptions
): NotificationEmailContent {
  const orderId = order.id;
  const nameText = buyerName(order);
  const nameHtml = escapeHtml(nameText);
  const amountValue = formatRupiah(order.amount);
  const detected = Boolean(options.qrisDetected);
  const intro = detected
    ? 'Pembayaran QRIS Anda terdeteksi dan sedang kami cek.'
    : 'Bukti pembayaran Anda sudah kami terima dan sedang dicek admin.';
  const amountText = amountValue ? `• Total Bayar: ${amountValue}` : '';
  const amountHtml = amountValue
    ? `<tr><td style="padding:6px 0;color:#64748b">Total Bayar</td><td style="padding:6px 0;text-align:right;font-weight:800;font-size:16px;color:#1e40af">${amountValue}</td></tr>`
    : '';
  const base = legalBase();

  return {
    subject: `⏳ Pembayaran Sedang Dicek — ${orderId}`,
    replyTo: cleanEnvVar('NOTIFICATION_SUPPORT_REPLY_TO') || DEFAULT_SUPPORT_EMAIL,
    text: [
      `Halo ${nameText},`,
      '',
      intro,
      'Jangan bayar ulang.',
      '',
      'Ringkasan order:',
      `• Order ID: ${orderId}`,
      amountText,
      '• Status: Sedang dicek',
      '',
      'Halaman pesanan Anda akan menampilkan status terbaru. Kami kabari lagi setelah pembayaran terverifikasi.',
      '',
      `Syarat & Ketentuan: ${base}/syarat-ketentuan`,
      `Kebijakan Privasi: ${base}/kebijakan-privasi`,
      '',
      '— Make it Better Studio',
    ]
      .filter(Boolean)
      .join('\n'),
    html: [
      `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
      `<h2 style="margin:0 0 4px;color:#d97706">⏳ Pembayaran Sedang Dicek</h2>`,
      `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Make it Better Studio</p>`,
      `<p style="font-size:13px;color:#334155">Halo <strong>${nameHtml}</strong>, ${escapeHtml(intro)}</p>`,
      `<div style="background:#fffbeb;border:1px solid #fef3c7;border-radius:8px;padding:12px;margin:16px 0;font-size:12px;color:#92400e"><strong>Jangan bayar ulang.</strong> Admin sedang mengecek pembayaran Anda.</div>`,
      `<table style="width:100%;font-size:13px;border-collapse:collapse">`,
      `<tr><td style="padding:6px 0;color:#64748b">Order ID</td><td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">${escapeHtml(orderId)}</td></tr>`,
      amountHtml,
      `</table>`,
      `<p style="font-size:13px;color:#334155;margin:16px 0 0">Halaman pesanan Anda akan menampilkan status terbaru. Kami kabari lagi setelah pembayaran terverifikasi.</p>`,
      legalFooterHtml(base),
      `</div>`,
    ].join(''),
  };
}

function buildCanceledEmail(order: BuyerNotificationOrder): NotificationEmailContent {
  const orderId = order.id;
  const nameText = buyerName(order);
  const desiredSlug = order.desired_slug || '';
  const buyerNameHtml = escapeHtml(nameText);
  const desiredSlugHtml = escapeHtml(desiredSlug);
  const base = legalBase();
  const checkoutUrl = `${base}/checkout`;

  return {
    subject: `🚫 Pesanan ${orderId} Dibatalkan — Portfolio OS`,
    replyTo: cleanEnvVar('NOTIFICATION_ORDER_REPLY_TO') || DEFAULT_ORDER_EMAIL,
    text: [
      `Halo ${nameText},`,
      '',
      `Pesanan ${orderId} (slug '${desiredSlug}') telah dibatalkan.`,
      '',
      'Jika Anda belum membayar dan masih berminat, silakan buat pesanan baru:',
      checkoutUrl,
      '',
      `Syarat & Ketentuan: ${base}/syarat-ketentuan`,
      `Kebijakan Privasi: ${base}/kebijakan-privasi`,
      '',
      '— Portfolio OS',
    ].join('\n'),
    html: [
      `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
      `<h2 style="margin:0 0 4px;color:#dc2626">Pesanan Dibatalkan</h2>`,
      `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Portfolio OS</p>`,
      `<p style="font-size:13px;color:#334155">Halo <strong>${buyerNameHtml}</strong>,</p>`,
      `<p style="font-size:13px;color:#334155">Pesanan <code style="font-family:monospace;font-weight:bold">${escapeHtml(orderId)}</code> (slug <strong>${desiredSlugHtml}</strong>) telah dibatalkan.</p>`,
      `<p style="font-size:13px;margin:0 0 16px">Belum membayar dan masih berminat? Buat pesanan baru:</p>`,
      `<a href="${checkoutUrl}" style="display:inline-block;background:#d97706;color:#fff;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none">Buat Pesanan Baru</a>`,
      legalFooterHtml(base),
      `</div>`,
    ].join(''),
  };
}

function buildReopenedEmail(
  order: BuyerNotificationOrder,
  options: BuyerNotificationOptions
): NotificationEmailContent {
  const orderId = order.id;
  const nameText = buyerName(order);
  const desiredSlug = order.desired_slug || '';
  const needsNewProof = Boolean(options.needsNewProof);
  const nextStep = needsNewProof
    ? 'Bukti pembayaran lama sudah dihapus. Silakan unggah ulang bukti pembayaran melalui halaman pesanan Anda.'
    : 'Pembayaran Anda akan segera dicek admin.';
  const base = legalBase();

  return {
    subject: `🔄 Pesanan ${orderId} Dibuka Kembali — Portfolio OS`,
    replyTo: cleanEnvVar('NOTIFICATION_SUPPORT_REPLY_TO') || DEFAULT_SUPPORT_EMAIL,
    text: [
      `Halo ${nameText},`,
      '',
      `Pesanan ${orderId} (slug '${desiredSlug}') telah dibuka kembali dan masuk antrean verifikasi.`,
      nextStep,
      'Jangan bayar ulang.',
      '',
      `Syarat & Ketentuan: ${base}/syarat-ketentuan`,
      `Kebijakan Privasi: ${base}/kebijakan-privasi`,
      '',
      '— Make it Better Studio',
    ].join('\n'),
    html: [
      `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
      `<h2 style="margin:0 0 4px">🔄 Pesanan Dibuka Kembali</h2>`,
      `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Make it Better Studio</p>`,
      `<p style="font-size:13px;color:#334155">Halo <strong>${escapeHtml(nameText)}</strong>,</p>`,
      `<p style="font-size:13px;color:#334155">Pesanan <code style="font-family:monospace;font-weight:bold">${escapeHtml(orderId)}</code> (slug <strong>${escapeHtml(desiredSlug)}</strong>) telah dibuka kembali dan masuk antrean verifikasi.</p>`,
      `<p style="font-size:13px;color:#334155">${escapeHtml(nextStep)}</p>`,
      `<p style="font-size:13px;color:#92400e"><strong>Jangan bayar ulang.</strong></p>`,
      legalFooterHtml(base),
      `</div>`,
    ].join(''),
  };
}

function buildRefundedEmail(order: BuyerNotificationOrder): NotificationEmailContent {
  const orderId = order.id;
  const nameText = buyerName(order);
  const amountValue = formatRupiah(order.amount);
  const amountNote = amountValue ? ` sebesar ${amountValue}` : '';
  const base = legalBase();

  return {
    subject: `✅ Pengembalian Dana ${orderId} Sudah Dicatat — Portfolio OS`,
    replyTo: cleanEnvVar('NOTIFICATION_SUPPORT_REPLY_TO') || DEFAULT_SUPPORT_EMAIL,
    text: [
      `Halo ${nameText},`,
      '',
      `Pengembalian dana untuk pesanan ${orderId}${amountNote} sudah dicatat.`,
      'Jika dana belum masuk, hubungi admin dengan menyebutkan Order ID dan nominal di atas.',
      '',
      `Syarat & Ketentuan: ${base}/syarat-ketentuan`,
      `Kebijakan Privasi: ${base}/kebijakan-privasi`,
      '',
      '— Make it Better Studio',
    ].join('\n'),
    html: [
      `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">`,
      `<h2 style="margin:0 0 4px">✅ Pengembalian Dana Selesai</h2>`,
      `<p style="color:#64748b;font-size:13px;margin:0 0 20px">Make it Better Studio</p>`,
      `<p style="font-size:13px;color:#334155">Halo <strong>${escapeHtml(nameText)}</strong>,</p>`,
      `<p style="font-size:13px;color:#334155">Pengembalian dana untuk pesanan <code style="font-family:monospace;font-weight:bold">${escapeHtml(orderId)}</code>${escapeHtml(amountNote)} sudah dicatat.</p>`,
      `<p style="font-size:13px;color:#334155">Jika dana belum masuk, hubungi admin dengan menyebutkan Order ID dan nominal di atas.</p>`,
      legalFooterHtml(base),
      `</div>`,
    ].join(''),
  };
}

function buildEmailContent(
  event: BuyerNotificationEvent,
  order: BuyerNotificationOrder,
  options: BuyerNotificationOptions
): NotificationEmailContent | null {
  switch (event) {
    case 'waiting_verification':
      return buildWaitingEmail(order, options);
    case 'canceled':
      // Hanya untuk batal manual tanpa jejak bayar; batal dengan refund sudah
      // memakai email lama di orderService.
      return options.refundPending ? null : buildCanceledEmail(order);
    case 'reopened':
      return buildReopenedEmail(order, options);
    case 'refunded':
      return buildRefundedEmail(order);
    default:
      return null;
  }
}

export async function notifyBuyer(
  event: BuyerNotificationEvent,
  order: BuyerNotificationOrder,
  options: BuyerNotificationOptions = {}
): Promise<BuyerNotificationResult> {
  if (isTestOrder(order)) {
    return { email: { sent: false, reason: 'order tes tidak dikirimi notifikasi' } };
  }

  const content = buildEmailContent(event, order, options);
  if (!content) {
    return { email: { sent: false, reason: 'email event ini tidak dikirim' } };
  }

  const email = await sendResendEmail({
    to: order.buyer_email || '',
    subject: content.subject,
    text: content.text,
    html: content.html,
    replyTo: content.replyTo,
  });
  return { email };
}
