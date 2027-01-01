/**
 * Cocokkan notifikasi QRIS merchant ke order aktif.
 * Tidak pernah mengaktifkan order — owner tetap cek mutasi.
 */

import crypto from 'crypto';
import { queryD1 } from '@/lib/cloudflareD1';
import {
  SHOPEE_PARTNER_PACKAGE,
  buildQrisDetectionFingerprint,
  parseQrisNotificationAmount,
} from '@/lib/billing/qrisDetect';
import { escapeTelegramHtml, type OrderRecord } from '@/lib/services/orderService';
import { notifyBuyer } from '@/lib/services/buyerNotificationService';

export type QrisDetectResultCode =
  | 'matched'
  | 'duplicate'
  | 'unmatched'
  | 'ambiguous'
  | 'late'
  | 'ignored_package'
  | 'unparsed';

export interface QrisDetectInput {
  packageName: string;
  title: string;
  text: string;
  postedAt: string;
}

export interface QrisDetectOutcome {
  result: QrisDetectResultCode;
  amount: number | null;
  orderId: string | null;
  message: string;
}

function hashFingerprint(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function sendTelegram(text: string, replyMarkup?: Record<string, unknown>): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        reply_markup: replyMarkup,
      }),
    });
  } catch (error) {
    console.error('[qrisDetect] Telegram gagal:', error);
  }
}

async function recordEvent(input: {
  fingerprint: string;
  amount: number | null;
  orderId: string | null;
  result: QrisDetectResultCode;
  packageName: string;
  postedAt: string;
}): Promise<boolean> {
  try {
    await queryD1(
      `INSERT INTO qris_detection_events (
         id, fingerprint, amount, order_id, result, package_name, posted_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        input.fingerprint,
        input.amount,
        input.orderId,
        input.result,
        input.packageName,
        input.postedAt,
        new Date().toISOString(),
      ]
    );
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('UNIQUE') || message.includes('unique')) {
      return false;
    }
    throw error;
  }
}

export async function detectQrisPayment(input: QrisDetectInput): Promise<QrisDetectOutcome> {
  const packageName = input.packageName.trim();
  if (packageName !== SHOPEE_PARTNER_PACKAGE) {
    return {
      result: 'ignored_package',
      amount: null,
      orderId: null,
      message: 'Paket aplikasi tidak diizinkan.',
    };
  }

  const fingerprint = hashFingerprint(
    buildQrisDetectionFingerprint({
      packageName,
      postedAt: input.postedAt,
      title: input.title,
      text: input.text,
    })
  );

  const existing = await queryD1<{ result: QrisDetectResultCode; order_id: string | null; amount: number | null }>(
    'SELECT result, order_id, amount FROM qris_detection_events WHERE fingerprint = ? LIMIT 1',
    [fingerprint]
  );
  if (existing[0]) {
    return {
      result: 'duplicate',
      amount: existing[0].amount,
      orderId: existing[0].order_id,
      message: 'Notifikasi ini sudah diproses.',
    };
  }

  const combined = `${input.title}\n${input.text}`.trim();
  const amount = parseQrisNotificationAmount(combined);
  if (amount === null) {
    await recordEvent({
      fingerprint,
      amount: null,
      orderId: null,
      result: 'unparsed',
      packageName,
      postedAt: input.postedAt,
    });
    await sendTelegram(
      `⚠️ <b>Notifikasi QRIS tidak terbaca</b>\nPaket: <code>${escapeTelegramHtml(packageName)}</code>\nCek mutasi manual.`
    );
    return {
      result: 'unparsed',
      amount: null,
      orderId: null,
      message: 'Nominal tidak ditemukan di notifikasi.',
    };
  }

  const activeOrders = await queryD1<OrderRecord>(
    `SELECT * FROM orders
     WHERE amount = ?
       AND status IN ('pending_payment', 'waiting_verification', 'activating')`,
    [amount]
  );
  const expiredOrders = await queryD1<OrderRecord>(
    `SELECT * FROM orders
     WHERE amount = ?
       AND status = 'expired'
     ORDER BY created_at DESC
     LIMIT 5`,
    [amount]
  );

  if (activeOrders.length === 1 && expiredOrders.length > 0) {
    await recordEvent({
      fingerprint,
      amount,
      orderId: activeOrders[0].id,
      result: 'ambiguous',
      packageName,
      postedAt: input.postedAt,
    });
    await sendTelegram(
      `⚠️ <b>Deteksi QRIS ambigu</b>\nNominal <b>Rp ${amount.toLocaleString('id-ID')}</b> cocok ke order aktif <code>${escapeTelegramHtml(activeOrders[0].id)}</code>, tetapi ada order kedaluwarsa dengan nominal sama.\nJangan aktifkan sebelum cek mutasi dan waktu bayar.`
    );
    return {
      result: 'ambiguous',
      amount,
      orderId: activeOrders[0].id,
      message: 'Nominal bentrok dengan order kedaluwarsa.',
    };
  }

  if (activeOrders.length === 0 && expiredOrders.length > 0) {
    await recordEvent({
      fingerprint,
      amount,
      orderId: expiredOrders[0].id,
      result: 'late',
      packageName,
      postedAt: input.postedAt,
    });
    await sendTelegram(
      `⚠️ <b>Pembayaran QRIS telat terdeteksi</b>\nNominal <b>Rp ${amount.toLocaleString('id-ID')}</b> cocok ke order kedaluwarsa <code>${escapeTelegramHtml(expiredOrders[0].id)}</code>.\nCek mutasi, lalu Buka Kembali / aktivasi telat jika uang memang masuk.`
    );
    return {
      result: 'late',
      amount,
      orderId: expiredOrders[0].id,
      message: 'Order sudah kedaluwarsa.',
    };
  }

  if (activeOrders.length !== 1) {
    await recordEvent({
      fingerprint,
      amount,
      orderId: null,
      result: activeOrders.length > 1 ? 'ambiguous' : 'unmatched',
      packageName,
      postedAt: input.postedAt,
    });
    await sendTelegram(
      `⚠️ <b>Uang QRIS masuk tanpa order tunggal</b>\nNominal <b>Rp ${amount.toLocaleString('id-ID')}</b>.\nCek mutasi manual. Jangan menebak order.`
    );
    return {
      result: activeOrders.length > 1 ? 'ambiguous' : 'unmatched',
      amount,
      orderId: null,
      message: 'Tidak ada tepat satu order aktif untuk nominal ini.',
    };
  }

  const order = activeOrders[0];
  const now = new Date().toISOString();
  const justDetected = order.status === 'pending_payment';
  const alreadyQrisDetected = Boolean(
    typeof order.qris_detected_at === 'string' && order.qris_detected_at.trim()
  );

  if (justDetected) {
    const updated = await queryD1<{ id: string }>(
      `UPDATE orders
       SET status = 'waiting_verification',
           qris_detected_at = ?,
           updated_at = ?
       WHERE id = ?
         AND status = 'pending_payment'
         AND amount = ?
       RETURNING id`,
      [now, now, order.id, amount]
    );
    if (updated.length === 0) {
      await recordEvent({
        fingerprint,
        amount,
        orderId: order.id,
        result: 'ambiguous',
        packageName,
        postedAt: input.postedAt,
      });
      return {
        result: 'ambiguous',
        amount,
        orderId: order.id,
        message: 'Order berubah status saat deteksi.',
      };
    }
  } else if (order.status === 'waiting_verification') {
    await queryD1(
      `UPDATE orders
       SET qris_detected_at = COALESCE(qris_detected_at, ?)
       WHERE id = ?
         AND status = 'waiting_verification'
         AND amount = ?`,
      [now, order.id, amount]
    );
  }

  const inserted = await recordEvent({
    fingerprint,
    amount,
    orderId: order.id,
    result: 'matched',
    packageName,
    postedAt: input.postedAt,
  });
  if (!inserted) {
    return {
      result: 'duplicate',
      amount,
      orderId: order.id,
      message: 'Notifikasi ini sudah diproses.',
    };
  }

  // Notifikasi ulang Shopee (fingerprint baru) pada order yang sudah tercatat
  // qris_detected_at tidak boleh spam Telegram. Deteksi pertama pada order
  // yang sudah waiting_verification (bukti diunggah lebih dulu) tetap dikirim.
  if (justDetected || !alreadyQrisDetected) {
    await sendTelegram(
      `✅ <b>Pembayaran QRIS terdeteksi</b>\n\n` +
        `ID: <code>${escapeTelegramHtml(order.id)}</code>\n` +
        `Slug: <code>${escapeTelegramHtml(order.desired_slug)}</code>\n` +
        `Pembeli: ${escapeTelegramHtml(order.buyer_name)}\n` +
        `Nominal: <b>Rp ${amount.toLocaleString('id-ID')}</b>\n\n` +
        `⚠️ Cek mutasi Shopee Partner / rekening dulu. Deteksi ini bukan aktivasi.\n` +
        `Jika mutasi cocok, aktifkan order dari panel atau tombol di bawah.`,
      {
        inline_keyboard: [
          [
            { text: '✅ Verifikasi & Aktifkan', callback_data: `activate_${order.id}` },
            { text: '❌ Batalkan Order', callback_data: `cancel_${order.id}` },
          ],
        ],
      }
    );
  }

  // Kabari pembeli sekali saat transisi pending_payment → waiting_verification.
  // Best-effort: kegagalan notifikasi tidak mengubah hasil deteksi.
  if (justDetected) {
    try {
      await notifyBuyer('waiting_verification', order, { qrisDetected: true });
    } catch (err) {
      console.error('[qrisDetect] Notifikasi pembeli gagal:', err);
    }
  }

  return {
    result: 'matched',
    amount,
    orderId: order.id,
    message: 'Pembayaran terdeteksi. Menunggu verifikasi owner.',
  };
}
