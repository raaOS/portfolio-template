import { revalidatePath } from 'next/cache';
import { queryD1 } from '@/lib/cloudflareD1';
import { APP_VERSION, DEFAULT_SITE_URL } from '@/lib/constants';
import { formatIdr } from '@/constants/pricing';
import { escapeTelegramHtml } from '@/lib/services/orderService';
import {
  getVacationMode,
  sanitizeVacationMessage,
  setVacationMode,
  type VacationModeConfig,
} from '@/lib/services/vacationModeService';
import {
  getBasePrice,
  getBundleTiers,
  getOwnerWhatsapp,
  updateOwnerWhatsapp,
} from '@/lib/services/pricingConfigService';
import { createCoupon, listCoupons, updateCoupon } from '@/lib/services/couponService';
import { getPaymentConfig, updatePaymentConfig } from '@/lib/services/paymentConfigService';
import { buildWhatsAppLink } from '@/utils/whatsappLink';
import { TG_BTN_DEPLOY_QUEUE } from './deployFlow';

export { TG_BTN_DEPLOY_QUEUE };
export const TG_BTN_PENDING = '📦 Order Pending';
export const TG_BTN_REVENUE = '📊 Ringkasan Omzet';
export const TG_BTN_PRICING = '💰 Harga & Kupon';
export const TG_BTN_STATUS = '🩺 Status Website';
export const TG_BTN_VACATION = '🌴 Mode Cuti';
export const TG_BTN_PAYMENT = '⏸️ Pembayaran';

export const ADMIN_REPLY_KEYBOARD = {
  keyboard: [
    [{ text: TG_BTN_PENDING }, { text: TG_BTN_REVENUE }],
    [{ text: TG_BTN_PRICING }, { text: TG_BTN_STATUS }],
    [{ text: TG_BTN_VACATION }, { text: TG_BTN_PAYMENT }],
    [{ text: TG_BTN_DEPLOY_QUEUE }],
  ],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'Pilih menu...',
};

export type InlineKeyboard = {
  inline_keyboard: Array<Array<{ text: string; callback_data: string }>>;
};

export interface TelegramReplyPayload {
  text: string;
  reply_markup?: InlineKeyboard | typeof ADMIN_REPLY_KEYBOARD;
}

const ADMIN_STATE_KEY = 'telegram_admin_state';
const ADMIN_STATE_TTL_MS = 10 * 60_000; // 10 menit
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const MONTH_NAMES_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function revalidateStorefrontPages(): void {
  try {
    revalidatePath('/harga');
    revalidatePath('/checkout');
  } catch {
    // Abaikan saat dipanggil di luar konteks Next.js (mis. unit test)
  }
}

export function formatWibDatePlusDays(days: number, now = new Date()): string {
  const target = new Date(now.getTime() + WIB_OFFSET_MS + days * 86_400_000);
  const d = target.getUTCDate();
  const m = MONTH_NAMES_ID[target.getUTCMonth()] ?? '';
  const y = target.getUTCFullYear();
  return `${d} ${m} ${y}`;
}

export function buildVacationMessageForDays(days: number, now = new Date()): string {
  const returnDate = formatWibDatePlusDays(days, now);
  return `Saat ini kami sedang libur operasional sementara. Pesanan tetap bisa masuk dan akan diaktifkan mulai ${returnDate}.`;
}

export function formatCustomVacationInput(rawText: string): string {
  const cleaned = sanitizeVacationMessage(rawText);
  if (!cleaned) return '';
  const looksLikeShortDate =
    cleaned.length <= 32 &&
    !/libur|cuti|aktivasi|operasional|pesanan/i.test(cleaned);
  if (looksLikeShortDate) {
    return `Saat ini kami sedang libur operasional sementara. Pesanan tetap bisa masuk dan akan diaktifkan mulai ${cleaned}.`;
  }
  return cleaned;
}

export type AdminPendingAction = 'awaiting_vacation_message' | 'awaiting_coupon_input' | null;

export async function setAdminPendingAction(action: AdminPendingAction): Promise<void> {
  const now = new Date();
  const payload = action
    ? { action, expiresAt: now.getTime() + ADMIN_STATE_TTL_MS }
    : { action: null, expiresAt: 0 };
  try {
    await queryD1(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key)
       DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [ADMIN_STATE_KEY, JSON.stringify(payload), now.toISOString()]
    );
  } catch (err) {
    console.warn('[telegramAdmin] Gagal simpan state admin:', err);
  }
}

export async function getAdminPendingAction(): Promise<AdminPendingAction> {
  try {
    const rows = await queryD1<{ value: string }>(
      'SELECT value FROM platform_settings WHERE key = ? LIMIT 1',
      [ADMIN_STATE_KEY]
    );
    if (rows.length === 0 || !rows[0].value) return null;
    const parsed = JSON.parse(rows[0].value) as { action?: unknown; expiresAt?: unknown };
    if (
      (parsed.action === 'awaiting_vacation_message' || parsed.action === 'awaiting_coupon_input') &&
      typeof parsed.expiresAt === 'number' &&
      Date.now() < parsed.expiresAt
    ) {
      return parsed.action;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildVacationMenuPayload(config: VacationModeConfig): {
  text: string;
  reply_markup: InlineKeyboard;
} {
  const statusLine = config.enabled
    ? '🌴 <b>Mode Cuti: AKTIF</b>'
    : '✅ <b>Mode Cuti: NONAKTIF</b> (Operasional normal 1×24 jam kerja)';
  const detailLine = config.enabled
    ? `\n\n📢 <b>Banner di /harga &amp; /checkout:</b>\n<i>${escapeTelegramHtml(config.message)}</i>`
    : '\n\nWebsite berjalan normal tanpa banner libur.';

  const buttons: Array<Array<{ text: string; callback_data: string }>> = config.enabled
    ? [
        [
          { text: '✏️ Ubah Tanggal / Pesan', callback_data: 'vacation_pick_date' },
          { text: '✅ Matikan Cuti', callback_data: 'vacation_off' },
        ],
        [{ text: '🔄 Cek Status', callback_data: 'vacation_status' }],
      ]
    : [
        [{ text: '🌴 Aktifkan Mode Cuti (Atur Tanggal)', callback_data: 'vacation_pick_date' }],
        [{ text: '🔄 Cek Status', callback_data: 'vacation_status' }],
      ];

  return {
    text: `${statusLine}${detailLine}`,
    reply_markup: { inline_keyboard: buttons },
  };
}

export function buildVacationDatePickerPayload(now = new Date()): {
  text: string;
  reply_markup: InlineKeyboard;
} {
  const d3 = formatWibDatePlusDays(3, now);
  const d7 = formatWibDatePlusDays(7, now);
  const d14 = formatWibDatePlusDays(14, now);

  return {
    text:
      '📅 <b>Pilih Tanggal Kembali Aktif (Mode Cuti)</b>\n\n' +
      'Pilih durasi cepat di bawah ini, atau pilih <b>Ketik Tanggal / Pesan Sendiri</b> untuk menulis jadwal kustom sebelum dipublish ke <code>/harga</code> &amp; <code>/checkout</code>:',
    reply_markup: {
      inline_keyboard: [
        [{ text: `📅 3 Hari (aktif mulai ${d3})`, callback_data: 'vacation_on_days_3' }],
        [{ text: `📅 7 Hari (aktif mulai ${d7})`, callback_data: 'vacation_on_days_7' }],
        [{ text: `📅 14 Hari (aktif mulai ${d14})`, callback_data: 'vacation_on_days_14' }],
        [{ text: '✍️ Ketik Tanggal / Pesan Sendiri', callback_data: 'vacation_custom_prompt' }],
        [
          { text: '⚡ Pesan Default', callback_data: 'vacation_on_default' },
          { text: '↩️ Kembali', callback_data: 'vacation_status' },
        ],
      ],
    },
  };
}

export async function buildPendingOrdersText(): Promise<string> {
  interface PendingRow {
    id: string;
    buyer_name: string;
    buyer_whatsapp: string;
    desired_slug: string;
    amount: number;
    status: string;
    created_at: string;
  }

  try {
    const rows = await queryD1<PendingRow>(
      `SELECT id, buyer_name, buyer_whatsapp, desired_slug, amount, status, created_at
       FROM orders
       WHERE status IN ('pending_verification', 'pending_payment')
       ORDER BY CASE WHEN status = 'pending_verification' THEN 0 ELSE 1 END, created_at DESC
       LIMIT 10`
    );

    if (rows.length === 0) {
      return '📦 <b>Order Pending: 0</b>\n\nSemua order sudah bersih — tidak ada yang menunggu verifikasi maupun pembayaran.';
    }

    const verifCount = rows.filter((r) => r.status === 'pending_verification').length;
    const payCount = rows.filter((r) => r.status === 'pending_payment').length;

    const lines = rows.map((row, idx) => {
      const badge = row.status === 'pending_verification' ? '🟡 Butuh Verifikasi' : '⏳ Belum Bayar';
      const wa = buildWhatsAppLink(row.buyer_whatsapp);
      const waPart = wa ? ` · <a href="${wa}">Chat WA</a>` : '';
      return (
        `${idx + 1}. <b>${escapeTelegramHtml(row.buyer_name)}</b> (${badge})\n` +
        `   <code>${escapeTelegramHtml(row.id)}</code> · <code>${escapeTelegramHtml(row.desired_slug)}</code> · <b>${formatIdr(row.amount)}</b>${waPart}`
      );
    });

    return (
      `📦 <b>Order Pending (${rows.length} terbaru)</b>\n` +
      `Butuh verifikasi: <b>${verifCount}</b> · Menunggu bayar: <b>${payCount}</b>\n\n` +
      lines.join('\n\n')
    );
  } catch (err) {
    console.error('[telegramAdmin] Gagal baca order pending:', err);
    return '❌ Gagal mengambil daftar order pending dari D1.';
  }
}

export async function buildRevenueSummaryText(now = new Date()): Promise<string> {
  const wibNow = new Date(now.getTime() + WIB_OFFSET_MS);
  const startOfDayUtc = new Date(
    Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), wibNow.getUTCDate()) - WIB_OFFSET_MS
  ).toISOString();
  const startOfMonthUtc = new Date(
    Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), 1) - WIB_OFFSET_MS
  ).toISOString();

  interface AggRow {
    today_count: number;
    today_sum: number;
    month_count: number;
    month_sum: number;
    all_count: number;
    all_sum: number;
    pending_verif: number;
    pending_pay: number;
  }

  try {
    const rows = await queryD1<AggRow>(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'activated' AND updated_at >= ? THEN 1 ELSE 0 END), 0) AS today_count,
         COALESCE(SUM(CASE WHEN status = 'activated' AND updated_at >= ? THEN amount ELSE 0 END), 0) AS today_sum,
         COALESCE(SUM(CASE WHEN status = 'activated' AND updated_at >= ? THEN 1 ELSE 0 END), 0) AS month_count,
         COALESCE(SUM(CASE WHEN status = 'activated' AND updated_at >= ? THEN amount ELSE 0 END), 0) AS month_sum,
         COALESCE(SUM(CASE WHEN status = 'activated' THEN 1 ELSE 0 END), 0) AS all_count,
         COALESCE(SUM(CASE WHEN status = 'activated' THEN amount ELSE 0 END), 0) AS all_sum,
         COALESCE(SUM(CASE WHEN status = 'pending_verification' THEN 1 ELSE 0 END), 0) AS pending_verif,
         COALESCE(SUM(CASE WHEN status = 'pending_payment' THEN 1 ELSE 0 END), 0) AS pending_pay
       FROM orders`,
      [startOfDayUtc, startOfDayUtc, startOfMonthUtc, startOfMonthUtc]
    );
    const agg = rows[0];
    if (!agg) return '📊 Belum ada data order.';

    return (
      '📊 <b>Ringkasan Omzet (WIB)</b>\n\n' +
      `• <b>Hari ini:</b> ${agg.today_count} order — <b>${formatIdr(Number(agg.today_sum))}</b>\n` +
      `• <b>Bulan ini:</b> ${agg.month_count} order — <b>${formatIdr(Number(agg.month_sum))}</b>\n` +
      `• <b>Total sepanjang waktu:</b> ${agg.all_count} order — <b>${formatIdr(Number(agg.all_sum))}</b>\n\n` +
      `⏳ <b>Antrean saat ini:</b> ${agg.pending_verif} butuh verifikasi · ${agg.pending_pay} belum bayar`
    );
  } catch (err) {
    console.error('[telegramAdmin] Gagal baca ringkasan omzet:', err);
    return '❌ Gagal mengambil ringkasan omzet dari D1.';
  }
}

export async function buildPricingAndCouponsPayload(): Promise<{
  text: string;
  reply_markup: InlineKeyboard;
}> {
  try {
    const [basePrice, tiers, waNumber, coupons] = await Promise.all([
      getBasePrice(),
      getBundleTiers(),
      getOwnerWhatsapp(),
      listCoupons().catch(() => []),
    ]);

    const tierLines = tiers.map((t) => `${t.minItems}+ gaya: diskon ${t.percent}%`).join(' · ');
    const activeCoupons = coupons.filter((c) => c.is_active === 1 && !c.archived_at);
    const couponText =
      activeCoupons.length === 0
        ? 'Tidak ada kupon aktif'
        : activeCoupons
            .slice(0, 6)
            .map((c) => {
              const disc = c.kind === 'percent' ? `${c.value}%` : formatIdr(c.value);
              const limit = c.max_redemptions ? `${c.redeemed_count}/${c.max_redemptions}` : `${c.redeemed_count}×`;
              return `• <code>${escapeTelegramHtml(c.code)}</code> (${disc}, dipakai ${limit})`;
            })
            .join('\n');

    return {
      text:
        '💰 <b>Harga, Kupon &amp; WhatsApp Aktif</b>\n\n' +
        `• <b>Harga dasar:</b> ${formatIdr(basePrice)} / template\n` +
        `• <b>Diskon bundel:</b> ${tierLines || 'Tidak ada'}\n` +
        `• <b>WA Owner:</b> ${waNumber ? `<code>${escapeTelegramHtml(waNumber)}</code>` : '<i>(kosong — tombol Pesan ke /checkout)</i>'}\n\n` +
        `🎟️ <b>Kupon Aktif (${activeCoupons.length}):</b>\n${couponText}\n\n` +
        '<i>Tip cepat: <code>/kupon LAUNCH20 20% 10</code> atau <code>/wa 6281234567890</code></i>',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '➕ Buat Kupon Baru', callback_data: 'coupon_create_prompt' },
            { text: '🔄 Kelola Kupon', callback_data: 'coupon_list' },
          ],
        ],
      },
    };
  } catch (err) {
    console.error('[telegramAdmin] Gagal baca harga & kupon:', err);
    return {
      text: '❌ Gagal mengambil data harga &amp; kupon.',
      reply_markup: { inline_keyboard: [] },
    };
  }
}

export async function buildCouponManagePayload(): Promise<{
  text: string;
  reply_markup: InlineKeyboard;
}> {
  const coupons = await listCoupons().catch(() => []);
  const visible = coupons.filter((c) => !c.archived_at).slice(0, 8);

  if (visible.length === 0) {
    return {
      text: '🎟️ <b>Kelola Kupon</b>\n\nBelum ada kupon yang dibuat. Klik <b>Buat Kupon Baru</b> untuk membuat kupon pertama.',
      reply_markup: {
        inline_keyboard: [
          [{ text: '➕ Buat Kupon Baru', callback_data: 'coupon_create_prompt' }],
          [{ text: '↩️ Kembali ke Harga & Kupon', callback_data: 'coupon_back_pricing' }],
        ],
      },
    };
  }

  const lines = visible.map((c) => {
    const status = c.is_active === 1 ? '🟢 Aktif' : '⏸️ Nonaktif';
    const disc = c.kind === 'percent' ? `${c.value}%` : formatIdr(c.value);
    const quota = c.max_redemptions ? `${c.redeemed_count}/${c.max_redemptions}` : `${c.redeemed_count}×`;
    return `• <code>${escapeTelegramHtml(c.code)}</code> — ${disc} (${quota}) · ${status}`;
  });

  const toggleRows = visible.map((c) => [
    {
      text: c.is_active === 1 ? `⏸️ Nonaktifkan ${c.code}` : `▶️ Aktifkan ${c.code}`,
      callback_data: `coupon_toggle_${c.id}`,
    },
  ]);

  return {
    text: `🎟️ <b>Kelola Kupon (${visible.length} terbaru)</b>\n\n${lines.join('\n')}\n\nTap tombol di bawah untuk mengaktifkan atau menonaktifkan kupon:`,
    reply_markup: {
      inline_keyboard: [
        ...toggleRows,
        [
          { text: '➕ Buat Kupon Baru', callback_data: 'coupon_create_prompt' },
          { text: '↩️ Kembali', callback_data: 'coupon_back_pricing' },
        ],
      ],
    },
  };
}

export async function createCouponFromTelegramInput(rawInput: string): Promise<{
  success: boolean;
  text: string;
  reply_markup?: InlineKeyboard;
}> {
  const tokens = rawInput.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) {
    return {
      success: false,
      text:
        '❌ Format kupon kurang lengkap.\n\nContoh yang benar:\n' +
        '• <code>LAUNCH20 20%</code> (diskon 20%, kuota bebas)\n' +
        '• <code>FLASH30 30% 10</code> (diskon 30%, maks 10×)\n' +
        '• <code>HEMAT50K 50000 5</code> (potongan Rp50.000, maks 5×)',
    };
  }

  const [rawCode, rawAmount, rawQuota] = tokens;
  const isPercent = rawAmount.endsWith('%');
  const numericAmount = Number(rawAmount.replace(/[%.,Rp\s]/gi, ''));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return {
      success: false,
      text: '❌ Nilai diskon tidak valid. Gunakan angka persen (mis. <code>20%</code>) atau nominal rupiah (mis. <code>50000</code>).',
    };
  }

  let maxRedemptions: number | null = null;
  if (rawQuota !== undefined) {
    const parsedQuota = Number(rawQuota.replace(/[.,]/g, ''));
    if (!Number.isInteger(parsedQuota) || parsedQuota <= 0) {
      return {
        success: false,
        text: '❌ Kuota pemakaian harus berupa bilangan bulat positif (mis. <code>10</code>).',
      };
    }
    maxRedemptions = parsedQuota;
  }

  const res = await createCoupon({
    code: rawCode,
    kind: isPercent ? 'percent' : 'fixed',
    value: Math.round(numericAmount),
    minSubtotal: 0,
    maxDiscount: null,
    appliesTo: null,
    maxRedemptions,
    isActive: true,
    note: 'Dibuat dari Telegram',
  });

  if (!res.success || !res.coupon) {
    return {
      success: false,
      text: `❌ ${escapeTelegramHtml(res.error || 'Gagal membuat kupon.')}`,
    };
  }

  const c = res.coupon;
  const discLabel = c.kind === 'percent' ? `${c.value}%` : formatIdr(c.value);
  const quotaLabel = c.max_redemptions ? `${c.max_redemptions}× pakai` : 'Tanpa batas kuota';

  return {
    success: true,
    text:
      `✅ <b>Kupon berhasil dibuat &amp; langsung aktif!</b>\n\n` +
      `• <b>Kode:</b> <code>${escapeTelegramHtml(c.code)}</code>\n` +
      `• <b>Diskon:</b> ${discLabel}\n` +
      `• <b>Kuota:</b> ${quotaLabel}`,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🔄 Kelola Kupon', callback_data: 'coupon_list' },
          { text: '➕ Buat Lagi', callback_data: 'coupon_create_prompt' },
        ],
      ],
    },
  };
}

export async function toggleCouponActiveFromTelegram(couponId: string): Promise<{
  success: boolean;
  error?: string;
  label?: string;
  payload?: { text: string; reply_markup: InlineKeyboard };
}> {
  const coupons = await listCoupons().catch(() => []);
  const target = coupons.find((c) => c.id === couponId && !c.archived_at);
  if (!target) {
    return { success: false, error: 'Kupon tidak ditemukan.' };
  }

  let appliesTo: string[] | null = null;
  if (target.applies_to) {
    try {
      const parsed = JSON.parse(target.applies_to);
      if (Array.isArray(parsed)) appliesTo = parsed;
    } catch {
      appliesTo = null;
    }
  }

  const nextActive = target.is_active !== 1;
  const res = await updateCoupon(target.id, {
    code: target.code,
    kind: target.kind,
    value: target.value,
    minSubtotal: target.min_subtotal,
    maxDiscount: target.max_discount,
    appliesTo,
    startsAt: target.starts_at,
    endsAt: target.ends_at,
    maxRedemptions: target.max_redemptions,
    maxPerEmail: target.max_per_email,
    isActive: nextActive,
    note: target.note,
  });

  if (!res.success) {
    return { success: false, error: res.error || 'Gagal memperbarui kupon.' };
  }

  const payload = await buildCouponManagePayload();
  return {
    success: true,
    label: nextActive ? `Kupon ${target.code} diaktifkan.` : `Kupon ${target.code} dinonaktifkan.`,
    payload,
  };
}

export async function buildWebsiteStatusText(): Promise<string> {
  const start = Date.now();
  let dbStatus = '🟢 Terhubung';
  let latencyMs = 0;

  try {
    await queryD1('SELECT 1 AS ok');
    latencyMs = Date.now() - start;
  } catch {
    dbStatus = '🔴 Bermasalah';
  }

  const [vacation, payment] = await Promise.all([
    getVacationMode(),
    getPaymentConfig().catch(() => null),
  ]);

  return (
    '🩺 <b>Status Website Produksi</b>\n\n' +
    `• <b>URL:</b> ${escapeTelegramHtml(DEFAULT_SITE_URL)}\n` +
    `• <b>Versi:</b> <code>v${escapeTelegramHtml(APP_VERSION)}</code>\n` +
    `• <b>Database D1:</b> ${dbStatus}${latencyMs > 0 ? ` (${latencyMs} ms)` : ''}\n` +
    `• <b>Mode Cuti:</b> ${vacation.enabled ? '🌴 AKTIF' : '✅ Nonaktif'}\n` +
    `• <b>Pembayaran Checkout:</b> ${payment?.isActive ? '🟢 Aktif' : '⏸️ Dijeda / Belum aktif'}`
  );
}

export async function buildPaymentControlPayload(): Promise<{
  text: string;
  reply_markup: InlineKeyboard;
}> {
  const config = await getPaymentConfig();
  const isActive = config.isActive;

  return {
    text:
      `💳 <b>Status Pembayaran Checkout: ${isActive ? '🟢 AKTIF' : '⏸️ DIJEDA'}</b>\n\n` +
      (isActive
        ? 'Pembeli dapat membuat pesanan dan melihat instruksi QRIS/transfer secara normal.'
        : 'Penerimaan pembayaran sedang dijeda sementara (form checkout menampilkan status jeda).'),
    reply_markup: {
      inline_keyboard: [
        [
          isActive
            ? { text: '⏸️ Jeda Pembayaran Sementara', callback_data: 'payment_pause' }
            : { text: '▶️ Aktifkan Pembayaran', callback_data: 'payment_resume' },
        ],
      ],
    },
  };
}

export async function togglePaymentFromTelegram(
  nextActive: boolean
): Promise<{ success: boolean; error?: string; payload?: { text: string; reply_markup: InlineKeyboard } }> {
  const result = await updatePaymentConfig({ isActive: nextActive });
  if (!result.success) {
    return { success: false, error: result.error || 'Gagal mengubah status pembayaran' };
  }
  revalidateStorefrontPages();
  const payload = await buildPaymentControlPayload();
  return { success: true, payload };
}

export async function handleWhatsappUpdateCommand(rawArg: string): Promise<string> {
  const res = await updateOwnerWhatsapp(rawArg);
  if (!res.success) {
    return `❌ ${escapeTelegramHtml(res.error || 'Nomor WhatsApp tidak valid.')}`;
  }
  revalidateStorefrontPages();
  return res.adminWhatsapp
    ? `✅ Nomor WhatsApp owner diperbarui ke <code>${escapeTelegramHtml(res.adminWhatsapp)}</code>.`
    : '✅ Nomor WhatsApp owner dikosongkan (tombol Pesan diarahkan ke /checkout).';
}

export async function applyVacationModeAndRevalidate(
  enabled: boolean,
  message?: string
): Promise<{ success: boolean; config?: VacationModeConfig; error?: string }> {
  const res = await setVacationMode(enabled, message);
  if (res.success) {
    revalidateStorefrontPages();
  }
  return res;
}
