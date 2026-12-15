import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { activateOrder, cancelOrder, escapeTelegramHtml, reopenOrder } from '@/lib/services/orderService';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { buildWhatsAppLink } from '@/utils/whatsappLink';

// SECURITY FIX (audit 2026-09-29):
// 1. Perbandingan secret pakai timing-safe equal.
// 2. Callback hanya diproses bila berasal dari chat admin
//    (TELEGRAM_ADMIN_CHAT_ID) — mengunci notifikasi ke chat yang benar.
// 3. buyer_whatsapp disanitasi (hanya digit) sebelum ditanam ke pesan HTML.

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface TelegramCallbackQuery {
  id?: string;
  data?: string;
  message?: {
    message_id?: number;
    text?: string;
    chat?: { id?: number };
  };
}

interface TelegramWebhookPayload {
  callback_query?: TelegramCallbackQuery;
}

export async function POST(request: NextRequest) {
  try {
    // SECURITY FIX (audit 2026-09-29): rate limit IP-only — webhook resmi
    // Telegram hanya butuh ~beberapa request/menit saat admin klik tombol.
    const rateLimit = await enforceRequestRateLimit(request, 'telegram_webhook', 30, 60_000, 300_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests', retryAfter: rateLimit.retryAfter },
        { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfter) } }
      );
    }

    // 1. SECURITY: Always verify secret header — reject if not configured
    const secret = process.env.TELEGRAM_BOT_SECRET;
    if (!secret) {
      console.warn('[TelegramWebhook] TELEGRAM_BOT_SECRET is not configured. Rejecting request.');
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 403 });
    }

    // Timing-safe compare (length bukan rahasia, lalu byte-per-byte tanpa short-circuit).
    const headerSecret = request.headers.get('x-telegram-bot-api-secret-token');
    if (!headerSecret || !safeEqual(headerSecret, secret)) {
      return NextResponse.json({ error: 'Unauthorized secret token' }, { status: 401 });
    }

    const payload = (await request.json()) as TelegramWebhookPayload;

    // Handle Callback Query (Inline Button Click)
    if (payload.callback_query) {
      const callbackQuery = payload.callback_query;
      const callbackData: string = callbackQuery.data || '';
      const chatId = callbackQuery.message?.chat?.id;
      const messageId = callbackQuery.message?.message_id;
      const botToken = process.env.TELEGRAM_BOT_TOKEN;

      // Izinkan hanya callback dari chat admin (fail-closed: tolak jika env belum dikonfigurasi).
      const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
      if (!adminChatId) {
        console.error('[TelegramWebhook] TELEGRAM_ADMIN_CHAT_ID is not configured. Rejecting callback.');
        return NextResponse.json({ error: 'Admin chat not configured' }, { status: 403 });
      }
      if (!chatId || String(chatId) !== adminChatId) {
        console.warn('[TelegramWebhook] Callback from unknown chat ignored:', chatId);
        return NextResponse.json({ ok: true });
      }

      // Dua langkah (audit alur bisnis 2026-11-13): tap pertama pada
      // activate_/cancel_ TIDAK langsung mengeksekusi — kirim pesan konfirmasi
      // dengan tombol kedua (confirm_*). Salah tap di notifikasi Telegram tidak
      // lagi langsung mengubah status order. reopen_ sengaja tetap satu tap
      // (dampaknya rendah: kembali ke antrean verifikasi).
      const isActivateTap =
        !callbackData.startsWith('confirm_') && callbackData.startsWith('activate_');
      const isCancelTap =
        !callbackData.startsWith('confirm_') && callbackData.startsWith('cancel_');

      if ((isActivateTap || isCancelTap) && botToken && chatId) {
        const action = isActivateTap ? 'activate' : 'cancel';
        const orderId = callbackData.slice(action.length + 1);

        if (botToken && callbackQuery.id) {
          await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text: 'Klik tombol konfirmasi di pesan baru untuk mengeksekusi.',
              show_alert: true,
            }),
          });
        }

        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: `⚠️ <b>Konfirmasi ${isActivateTap ? 'AKTIVASI' : 'PEMBATALAN/REFUND'}</b> order <code>${escapeTelegramHtml(orderId)}</code>\n\nTindakan ini langsung mengubah status order. ${isActivateTap ? 'Pastikan bukti bayar sudah benar.' : 'Pastikan refund ke pembeli sudah diatur.'}`,
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: isActivateTap ? '✅ Ya, Aktifkan' : '❌ Ya, Batalkan/Refund',
                    callback_data: `confirm_${action}_${orderId}`,
                  },
                  { text: '↩️ Tidak jadi', callback_data: 'noop' },
                ],
              ],
            },
          }),
        });

        return NextResponse.json({ ok: true });
      }

      if (callbackData === 'noop' && botToken && callbackQuery.id) {
        await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            callback_query_id: callbackQuery.id,
            text: 'Tidak ada aksi.',
          }),
        });
        return NextResponse.json({ ok: true });
      }

      // Handle Activate Order Button (setelah konfirmasi dua langkah)
      if (callbackData.startsWith('confirm_activate_')) {
        const orderId = callbackData.replace('confirm_activate_', '');

        const result = await activateOrder(orderId);

        if (botToken && callbackQuery.id) {
          await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text: result.success ? 'Order berhasil diaktifkan!' : result.message,
              show_alert: true,
            }),
          });
        }

        if (botToken && callbackQuery.message && chatId && messageId && result.success) {
          await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              message_id: messageId,
              text: `${escapeTelegramHtml(callbackQuery.message.text)}\n\n✅ <b>STATUS: ACTIVATED</b>\n<i>${escapeTelegramHtml(result.message)}</i>`,
              parse_mode: 'HTML',
            }),
          });
        }
      }

      // Handle Cancel / Refund Order Button (setelah konfirmasi dua langkah)
      if (callbackData.startsWith('confirm_cancel_')) {
        const orderId = callbackData.replace('confirm_cancel_', '');
        const result = await cancelOrder(orderId);

        if (botToken && callbackQuery.id) {
          await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text: result.success ? 'Order berhasil dibatalkan/direfund.' : result.message,
              show_alert: true,
            }),
          });
        }

        if (botToken && callbackQuery.message && chatId && messageId && result.success) {
          const waUrl = buildWhatsAppLink(result.order?.buyer_whatsapp);
          const waLink = waUrl
            ? `\n\n💬 <b>Chat WA Pembeli untuk Transfer Balik:</b> ${waUrl}`
            : '';

          await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              message_id: messageId,
              text: `${escapeTelegramHtml(callbackQuery.message.text)}\n\n❌ <b>STATUS: CANCELED / REFUNDED</b>\n<i>${escapeTelegramHtml(result.message)}</i>${waLink}`,
              parse_mode: 'HTML',
            }),
          });
        }
      }

      // Handle Reopen Order Button (pembatalan otomatis 7 hari / aktivasi gagal)
      if (callbackData.startsWith('reopen_')) {
        const orderId = callbackData.replace('reopen_', '');
        const result = await reopenOrder(orderId);

        if (botToken && callbackQuery.id) {
          await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text: result.message,
              show_alert: true,
            }),
          });
        }

        if (botToken && callbackQuery.message && chatId && messageId && result.success) {
          const waUrl = buildWhatsAppLink(result.order?.buyer_whatsapp);
          const waLink = waUrl
            ? `\n\n💬 <b>Chat WA Pembeli untuk minta upload ulang bukti:</b> ${waUrl}`
            : '';

          await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              message_id: messageId,
              text: `${escapeTelegramHtml(callbackQuery.message.text)}\n\n↩️ <b>STATUS: DIBUKA KEMBALI</b>\n<i>${escapeTelegramHtml(result.message)}</i>${waLink}`,
              parse_mode: 'HTML',
            }),
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error('Telegram Webhook error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
