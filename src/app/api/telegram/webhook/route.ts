import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { bootstrapD1Schema } from '@/lib/cloudflareD1';
import { activateOrder, cancelOrder, escapeTelegramHtml, reopenOrder } from '@/lib/services/orderService';
import { getVacationMode } from '@/lib/services/vacationModeService';
import {
  ADMIN_REPLY_KEYBOARD,
  applyVacationModeAndRevalidate,
  buildCouponManagePayload,
  buildPaymentControlPayload,
  buildPendingOrdersText,
  buildPricingAndCouponsPayload,
  buildRevenueSummaryText,
  buildVacationDatePickerPayload,
  buildVacationMenuPayload,
  buildVacationMessageForDays,
  buildWebsiteStatusText,
  createCouponFromTelegramInput,
  formatCustomVacationInput,
  getAdminPendingAction,
  handleWhatsappUpdateCommand,
  setAdminPendingAction,
  TG_BTN_PAYMENT,
  TG_BTN_PENDING,
  TG_BTN_PRICING,
  TG_BTN_REVENUE,
  TG_BTN_STATUS,
  TG_BTN_VACATION,
  toggleCouponActiveFromTelegram,
  togglePaymentFromTelegram,
} from '@/lib/telegram/adminCommands';
import {
  buildDeployQueuePayload,
  buildPostActivationDeployCard,
  handleDeployStatusCallback,
  handleDeployTicketCallback,
  handleFinishR2Callback,
  handleReissueHandoverCallback,
  TG_BTN_DEPLOY_QUEUE,
} from '@/lib/telegram/deployFlow';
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

interface TelegramMessage {
  message_id?: number;
  text?: string;
  chat?: { id?: number };
}

interface TelegramWebhookPayload {
  callback_query?: TelegramCallbackQuery;
  message?: TelegramMessage;
}

async function tgSendMessage(
  botToken: string,
  chatId: number,
  text: string,
  replyMarkup?: unknown
) {
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
}

async function tgEditMessage(
  botToken: string,
  chatId: number,
  messageId: number,
  text: string,
  replyMarkup?: unknown
) {
  await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
}

async function tgAnswerCallback(
  botToken: string,
  callbackQueryId: string,
  text: string,
  showAlert = false
) {
  await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      text,
      show_alert: showAlert,
    }),
  });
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

      // Dua langkah (audit alur bisnis 2026-11-13, reopen 2026-12-31): tap
      // pertama pada activate_/cancel_/reopen_ TIDAK langsung mengeksekusi —
      // kirim pesan konfirmasi dengan tombol kedua (confirm_*). Salah tap di
      // notifikasi Telegram tidak lagi langsung mengubah status order.
      const isActivateTap =
        !callbackData.startsWith('confirm_') && callbackData.startsWith('activate_');
      const isCancelTap =
        !callbackData.startsWith('confirm_') && callbackData.startsWith('cancel_');
      const isReopenTap =
        !callbackData.startsWith('confirm_') && callbackData.startsWith('reopen_');

      if ((isActivateTap || isCancelTap || isReopenTap) && botToken && chatId) {
        const action = isActivateTap ? 'activate' : isCancelTap ? 'cancel' : 'reopen';
        const orderId = callbackData.slice(action.length + 1);
        const confirmTitle =
          action === 'activate' ? 'AKTIVASI' : action === 'cancel' ? 'PEMBATALAN' : 'BUKA KEMBALI';
        const confirmBody =
          action === 'activate'
            ? 'Tindakan ini langsung mengubah status order. Pastikan mutasi pembayaran sudah dicek.'
            : action === 'cancel'
              ? 'Tindakan ini hanya membatalkan order. Uang tidak dikembalikan otomatis. Jika pembeli sudah bayar, transfer balik dilakukan manual.'
              : 'Tindakan ini mengembalikan order ke antrean verifikasi. Pembeli mungkin diminta unggah ulang bukti.';
        const confirmButton =
          action === 'activate'
            ? '✅ Ya, Aktifkan'
            : action === 'cancel'
              ? '❌ Ya, Batalkan Order'
              : '♻️ Ya, Buka Kembali';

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
            text: `⚠️ <b>Konfirmasi ${confirmTitle}</b> order <code>${escapeTelegramHtml(orderId)}</code>\n\n${confirmBody}`,
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: confirmButton,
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

        await bootstrapD1Schema();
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

          // Kirim kartu deploy mandiri per order (Langkah 1: alias + daftar CF).
          // Non-fatal: kegagalan cek alias tidak boleh menggagalkan aktivasi order.
          try {
            const deployCard = await buildPostActivationDeployCard(orderId);
            if (deployCard) {
              await tgSendMessage(botToken, chatId, deployCard.text, deployCard.reply_markup);
            }
          } catch (cardErr) {
            console.warn('[TelegramWebhook] Post-activation deploy card skipped:', cardErr);
          }
        }
      }

      // Handle Deploy Klien inline buttons (kartu mandiri per orderId — aman paralel)
      if (callbackData.startsWith('deploy_') && botToken && chatId) {
        const siteOrigin = (
          process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin || 'https://makeitbetter.my.id'
        ).replace(/\/$/, '');

        if (callbackData.startsWith('deploy_card_')) {
          const orderId = callbackData.slice('deploy_card_'.length);
          const card = await buildPostActivationDeployCard(orderId);
          if (callbackQuery.id) {
            await tgAnswerCallback(
              botToken,
              callbackQuery.id,
              card ? 'Kartu deploy dimuat.' : 'Order belum siap atau bukan order aktif.',
              !card
            );
          }
          if (card) {
            await tgSendMessage(botToken, chatId, card.text, card.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData.startsWith('deploy_ticket_')) {
          const orderId = callbackData.slice('deploy_ticket_'.length);
          const res = await handleDeployTicketCallback({
            orderId,
            chatId,
            messageId: messageId ?? null,
            siteOrigin,
          });
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, res.alert, !res.ok);
          }
          if (res.card) {
            if (messageId) {
              await tgEditMessage(botToken, chatId, messageId, res.card.text, res.card.reply_markup);
            } else {
              await tgSendMessage(botToken, chatId, res.card.text, res.card.reply_markup);
            }
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData.startsWith('deploy_status_')) {
          const orderId = callbackData.slice('deploy_status_'.length);
          const res = await handleDeployStatusCallback(orderId);
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, res.alert, !res.ok);
          }
          if (res.card) {
            if (messageId) {
              await tgEditMessage(botToken, chatId, messageId, res.card.text, res.card.reply_markup);
            } else {
              await tgSendMessage(botToken, chatId, res.card.text, res.card.reply_markup);
            }
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData.startsWith('deploy_r2_finish_')) {
          const orderId = callbackData.slice('deploy_r2_finish_'.length);
          const res = await handleFinishR2Callback({
            orderId,
            chatId,
            messageId: messageId ?? null,
          });
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, res.alert, true);
          }
          if (res.card && messageId) {
            await tgEditMessage(botToken, chatId, messageId, res.card.text, res.card.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData.startsWith('deploy_handover_')) {
          const orderId = callbackData.slice('deploy_handover_'.length);
          const res = await handleReissueHandoverCallback(orderId, siteOrigin);
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, res.alert, !res.ok);
          }
          if (res.card && messageId) {
            await tgEditMessage(botToken, chatId, messageId, res.card.text, res.card.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }
      }

      // Handle Cancel Order Button (setelah konfirmasi dua langkah).
      // Batal tidak mengembalikan uang otomatis.
      if (callbackData.startsWith('confirm_cancel_')) {
        const orderId = callbackData.replace('confirm_cancel_', '');
        const result = await cancelOrder(
          orderId,
          'Dibatalkan oleh Admin via Telegram. Jika pembayaran sudah masuk, pengembalian dana dilakukan manual.'
        );

        if (botToken && callbackQuery.id) {
          await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text: result.success
                ? 'Order dibatalkan. Uang tidak dikembalikan otomatis.'
                : result.message,
              show_alert: true,
            }),
          });
        }

        if (botToken && callbackQuery.message && chatId && messageId && result.success) {
          const amountLabel =
            typeof result.order?.amount === 'number'
              ? `Rp${result.order.amount.toLocaleString('id-ID')}`
              : '';
          const waText = result.order?.id
            ? Number(result.order.refund_required) === 1
              ? `Halo, pesanan ${result.order.id} telah dibatalkan.${amountLabel ? ` Nominal ${amountLabel}.` : ''} Jika Anda sudah membayar, kita bahas pengembalian dana.`
              : `Halo, pesanan ${result.order.id} telah dibatalkan.${amountLabel ? ` Nominal ${amountLabel}.` : ''}`
            : undefined;
          const waUrl = buildWhatsAppLink(result.order?.buyer_whatsapp, waText);
          const waLink = waUrl
            ? `\n\n💬 <b>Chat WA Pembeli jika perlu transfer balik:</b> ${waUrl}`
            : '';

          await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              message_id: messageId,
              text: `${escapeTelegramHtml(callbackQuery.message.text)}\n\n❌ <b>STATUS: CANCELED</b>\nUang tidak dikembalikan otomatis.\n<i>${escapeTelegramHtml(result.message)}</i>${waLink}`,
              parse_mode: 'HTML',
            }),
          });
        }
      }

      // Handle Mode Cuti inline buttons (menu, pilih tanggal, custom prompt, on/off)
      if (callbackData.startsWith('vacation_') && botToken) {
        if (callbackData === 'vacation_status' || callbackData === 'vacation_cancel_input') {
          if (callbackData === 'vacation_cancel_input') {
            await setAdminPendingAction(null);
          }
          const current = await getVacationMode();
          const menu = buildVacationMenuPayload(current);
          if (callbackQuery.id) {
            await tgAnswerCallback(
              botToken,
              callbackQuery.id,
              callbackData === 'vacation_cancel_input' ? 'Input dibatalkan.' : 'Status diperbarui.'
            );
          }
          if (chatId && messageId) {
            await tgEditMessage(botToken, chatId, messageId, menu.text, menu.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData === 'vacation_pick_date') {
          const picker = buildVacationDatePickerPayload();
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, 'Pilih jadwal kembali aktif.');
          }
          if (chatId && messageId) {
            await tgEditMessage(botToken, chatId, messageId, picker.text, picker.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData === 'vacation_custom_prompt') {
          await setAdminPendingAction('awaiting_vacation_message');
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, 'Silakan ketik tanggal atau pesan cuti.');
          }
          if (chatId && messageId) {
            await tgEditMessage(
              botToken,
              chatId,
              messageId,
              '✍️ <b>Ketik Tanggal Kembali / Pesan Mode Cuti</b>\n\n' +
                'Balas pesan ini dengan tanggal kembali (contoh: <code>26 Des 2026</code>) atau pesan lengkap (contoh: <code>Libur s/d 25 Des, aktivasi dimulai 26 Des</code>).\n\n' +
                '<i>Pesan berikutnya yang kamu kirim akan langsung dipublish ke /harga &amp; /checkout (berlaku 10 menit).</i>',
              {
                inline_keyboard: [[{ text: '❌ Batal', callback_data: 'vacation_cancel_input' }]],
              }
            );
          }
          return NextResponse.json({ ok: true });
        }

        const daysMatch = /^vacation_on_days_(\d+)$/.exec(callbackData);
        if (
          daysMatch ||
          callbackData === 'vacation_on_default' ||
          callbackData === 'vacation_on' ||
          callbackData === 'vacation_off'
        ) {
          await setAdminPendingAction(null);
          const nextEnabled = callbackData !== 'vacation_off';
          const customMessage = daysMatch
            ? buildVacationMessageForDays(Number(daysMatch[1]))
            : undefined;
          const result = await applyVacationModeAndRevalidate(nextEnabled, customMessage);

          if (callbackQuery.id) {
            await tgAnswerCallback(
              botToken,
              callbackQuery.id,
              result.success
                ? nextEnabled
                  ? 'Mode Cuti dipublish ke website!'
                  : 'Mode Cuti dimatikan.'
                : result.error || 'Gagal mengubah Mode Cuti.',
              true
            );
          }

          if (chatId && messageId && result.success && result.config) {
            const menu = buildVacationMenuPayload(result.config);
            await tgEditMessage(botToken, chatId, messageId, menu.text, menu.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }
      }

      // Handle Kupon inline buttons (buat kupon baru, kelola, aktif/nonaktif)
      if (callbackData.startsWith('coupon_') && botToken) {
        if (callbackData === 'coupon_back_pricing' || callbackData === 'coupon_cancel_input') {
          if (callbackData === 'coupon_cancel_input') {
            await setAdminPendingAction(null);
          }
          const pricing = await buildPricingAndCouponsPayload();
          if (callbackQuery.id) {
            await tgAnswerCallback(
              botToken,
              callbackQuery.id,
              callbackData === 'coupon_cancel_input' ? 'Pembuatan kupon dibatalkan.' : 'Kembali.'
            );
          }
          if (chatId && messageId) {
            await tgEditMessage(botToken, chatId, messageId, pricing.text, pricing.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData === 'coupon_list') {
          await setAdminPendingAction(null);
          const manage = await buildCouponManagePayload();
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, 'Daftar kupon dimuat.');
          }
          if (chatId && messageId) {
            await tgEditMessage(botToken, chatId, messageId, manage.text, manage.reply_markup);
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData === 'coupon_create_prompt') {
          await setAdminPendingAction('awaiting_coupon_input');
          if (callbackQuery.id) {
            await tgAnswerCallback(botToken, callbackQuery.id, 'Silakan ketik format kupon baru.');
          }
          if (chatId && messageId) {
            await tgEditMessage(
              botToken,
              chatId,
              messageId,
              '➕ <b>Buat Kupon Baru</b>\n\n' +
                'Balas pesan ini dengan 1 baris format: <code>KODE DISKON [KUOTA]</code>\n\n' +
                'Contoh:\n' +
                '• <code>LAUNCH20 20%</code> (diskon 20%, tanpa batas kuota)\n' +
                '• <code>FLASH30 30% 10</code> (diskon 30%, maks 10× pakai)\n' +
                '• <code>HEMAT50K 50000 5</code> (potongan Rp50.000, maks 5×)\n\n' +
                '<i>Berlaku 10 menit — kupon yang dibuat langsung aktif di /checkout.</i>',
              {
                inline_keyboard: [[{ text: '❌ Batal', callback_data: 'coupon_cancel_input' }]],
              }
            );
          }
          return NextResponse.json({ ok: true });
        }

        if (callbackData.startsWith('coupon_toggle_')) {
          const couponId = callbackData.replace('coupon_toggle_', '');
          const result = await toggleCouponActiveFromTelegram(couponId);
          if (callbackQuery.id) {
            await tgAnswerCallback(
              botToken,
              callbackQuery.id,
              result.success ? result.label || 'Status kupon diperbarui.' : result.error || 'Gagal memperbarui kupon.',
              true
            );
          }
          if (chatId && messageId && result.success && result.payload) {
            await tgEditMessage(
              botToken,
              chatId,
              messageId,
              result.payload.text,
              result.payload.reply_markup
            );
          }
          return NextResponse.json({ ok: true });
        }
      }

      // Handle Jeda / Aktifkan Pembayaran inline buttons
      if ((callbackData === 'payment_pause' || callbackData === 'payment_resume') && botToken) {
        const nextActive = callbackData === 'payment_resume';
        const result = await togglePaymentFromTelegram(nextActive);
        if (callbackQuery.id) {
          await tgAnswerCallback(
            botToken,
            callbackQuery.id,
            result.success
              ? nextActive
                ? 'Pembayaran diaktifkan kembali.'
                : 'Pembayaran dijeda sementara.'
              : result.error || 'Gagal mengubah status pembayaran.',
            true
          );
        }
        if (chatId && messageId && result.success && result.payload) {
          await tgEditMessage(
            botToken,
            chatId,
            messageId,
            result.payload.text,
            result.payload.reply_markup
          );
        }
        return NextResponse.json({ ok: true });
      }

      // Handle Reopen Order Button setelah konfirmasi dua langkah
      if (callbackData.startsWith('confirm_reopen_')) {
        const orderId = callbackData.replace('confirm_reopen_', '');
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

    // Handle Admin Text Commands (mis. /cuti, /cuti on <pesan>, /cuti off)
    if (payload.message?.text) {
      const chatId = payload.message.chat?.id;
      const botToken = process.env.TELEGRAM_BOT_TOKEN;
      const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();

      if (!adminChatId) {
        console.error('[TelegramWebhook] TELEGRAM_ADMIN_CHAT_ID is not configured. Rejecting message.');
        return NextResponse.json({ error: 'Admin chat not configured' }, { status: 403 });
      }
      if (!chatId || String(chatId) !== adminChatId) {
        console.warn('[TelegramWebhook] Message from unknown chat ignored:', chatId);
        return NextResponse.json({ ok: true });
      }

      const trimmed = payload.message.text.trim();
      if (!botToken || !chatId) {
        return NextResponse.json({ ok: true });
      }

      const isMenuCommand = /^\/(start|menu)(?:@[A-Za-z0-9_]+)?$/i.test(trimmed);
      if (isMenuCommand) {
        await setAdminPendingAction(null);
        await tgSendMessage(
          botToken,
          chatId,
          '🎛️ <b>Panel Kontrol Owner — Make it Better Studio</b>\n\nPilih menu di bawah untuk memantau order, omzet, harga/kupon, status website, Mode Cuti, atau jeda pembayaran:',
          ADMIN_REPLY_KEYBOARD
        );
        return NextResponse.json({ ok: true });
      }

      // Tombol Reply Keyboard
      if (trimmed === TG_BTN_PENDING) {
        await setAdminPendingAction(null);
        const text = await buildPendingOrdersText();
        await tgSendMessage(botToken, chatId, text, ADMIN_REPLY_KEYBOARD);
        return NextResponse.json({ ok: true });
      }

      if (trimmed === TG_BTN_REVENUE) {
        await setAdminPendingAction(null);
        const text = await buildRevenueSummaryText();
        await tgSendMessage(botToken, chatId, text, ADMIN_REPLY_KEYBOARD);
        return NextResponse.json({ ok: true });
      }

      if (trimmed === TG_BTN_PRICING) {
        await setAdminPendingAction(null);
        const pricing = await buildPricingAndCouponsPayload();
        await tgSendMessage(botToken, chatId, pricing.text, pricing.reply_markup);
        return NextResponse.json({ ok: true });
      }

      if (trimmed === TG_BTN_STATUS) {
        await setAdminPendingAction(null);
        const text = await buildWebsiteStatusText();
        await tgSendMessage(botToken, chatId, text, ADMIN_REPLY_KEYBOARD);
        return NextResponse.json({ ok: true });
      }

      if (trimmed === TG_BTN_VACATION) {
        await setAdminPendingAction(null);
        const current = await getVacationMode();
        const menu = buildVacationMenuPayload(current);
        await tgSendMessage(botToken, chatId, menu.text, menu.reply_markup);
        return NextResponse.json({ ok: true });
      }

      if (trimmed === TG_BTN_PAYMENT) {
        await setAdminPendingAction(null);
        const payPayload = await buildPaymentControlPayload();
        await tgSendMessage(botToken, chatId, payPayload.text, payPayload.reply_markup);
        return NextResponse.json({ ok: true });
      }

      if (trimmed === TG_BTN_DEPLOY_QUEUE || /^\/deploy(?:@[A-Za-z0-9_]+)?$/i.test(trimmed)) {
        await setAdminPendingAction(null);
        const queue = await buildDeployQueuePayload();
        await tgSendMessage(botToken, chatId, queue.text, queue.reply_markup ?? ADMIN_REPLY_KEYBOARD);
        return NextResponse.json({ ok: true });
      }

      // Perintah teks /kupon <KODE> <DISKON[%]> [KUOTA]
      const kuponMatch = /^\/kupon(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i.exec(trimmed);
      if (kuponMatch) {
        await setAdminPendingAction(null);
        const arg = (kuponMatch[1] ?? '').trim();
        if (!arg) {
          const manage = await buildCouponManagePayload();
          await tgSendMessage(botToken, chatId, manage.text, manage.reply_markup);
        } else {
          const created = await createCouponFromTelegramInput(arg);
          await tgSendMessage(botToken, chatId, created.text, created.reply_markup);
        }
        return NextResponse.json({ ok: true });
      }

      // Perintah teks /wa <nomor>
      const waMatch = /^\/wa(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i.exec(trimmed);
      if (waMatch) {
        await setAdminPendingAction(null);
        const replyText = await handleWhatsappUpdateCommand((waMatch[1] ?? '').trim());
        await tgSendMessage(botToken, chatId, replyText, ADMIN_REPLY_KEYBOARD);
        return NextResponse.json({ ok: true });
      }

      // Perintah teks /cuti [on <pesan> | off | status]
      const cutiMatch = /^\/cuti(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i.exec(trimmed);
      if (cutiMatch) {
        await setAdminPendingAction(null);
        const argRaw = (cutiMatch[1] ?? '').trim();
        const lowerArg = argRaw.toLowerCase();

        if (!argRaw || lowerArg === 'status') {
          const current = await getVacationMode();
          const menu = buildVacationMenuPayload(current);
          await tgSendMessage(botToken, chatId, menu.text, menu.reply_markup);
        } else if (lowerArg === 'on' || lowerArg.startsWith('on ')) {
          const customMessage = argRaw.slice(2).trim();
          const formatted = customMessage ? formatCustomVacationInput(customMessage) : undefined;
          const result = await applyVacationModeAndRevalidate(true, formatted);
          if (result.success && result.config) {
            const menu = buildVacationMenuPayload(result.config);
            await tgSendMessage(botToken, chatId, menu.text, menu.reply_markup);
          } else {
            await tgSendMessage(
              botToken,
              chatId,
              `❌ Gagal mengaktifkan Mode Cuti: ${escapeTelegramHtml(result.error || 'Kesalahan server')}`
            );
          }
        } else if (lowerArg === 'off') {
          const result = await applyVacationModeAndRevalidate(false, '');
          if (result.success && result.config) {
            const menu = buildVacationMenuPayload(result.config);
            await tgSendMessage(botToken, chatId, menu.text, menu.reply_markup);
          } else {
            await tgSendMessage(
              botToken,
              chatId,
              `❌ Gagal mematikan Mode Cuti: ${escapeTelegramHtml(result.error || 'Kesalahan server')}`
            );
          }
        } else {
          await tgSendMessage(
            botToken,
            chatId,
            'ℹ️ Format perintah Mode Cuti:\n' +
              '• <code>/cuti</code> — buka menu & cek status\n' +
              '• <code>/cuti on</code> — aktifkan pesan default\n' +
              '• <code>/cuti on 26 Des 2026</code> — aktifkan dengan tanggal kembali\n' +
              '• <code>/cuti off</code> — matikan Mode Cuti'
          );
        }
        return NextResponse.json({ ok: true });
      }

      // Tangkap balasan teks bebas jika sedang menunggu input tanggal/pesan Mode Cuti atau Kupon
      if (!trimmed.startsWith('/')) {
        const pendingAction = await getAdminPendingAction();
        if (pendingAction === 'awaiting_vacation_message') {
          await setAdminPendingAction(null);
          const formatted = formatCustomVacationInput(trimmed);
          const result = await applyVacationModeAndRevalidate(true, formatted || undefined);
          if (result.success && result.config) {
            const menu = buildVacationMenuPayload(result.config);
            await tgSendMessage(
              botToken,
              chatId,
              `✅ <b>Mode Cuti dipublish!</b>\n\n${menu.text}`,
              menu.reply_markup
            );
          } else {
            await tgSendMessage(
              botToken,
              chatId,
              `❌ Gagal mempublish Mode Cuti: ${escapeTelegramHtml(result.error || 'Kesalahan server')}`
            );
          }
        } else if (pendingAction === 'awaiting_coupon_input') {
          const created = await createCouponFromTelegramInput(trimmed);
          if (created.success) {
            await setAdminPendingAction(null);
          }
          await tgSendMessage(botToken, chatId, created.text, created.reply_markup);
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error('Telegram Webhook error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
