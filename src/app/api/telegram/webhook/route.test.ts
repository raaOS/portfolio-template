import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  activateOrderMock,
  cancelOrderMock,
  reopenOrderMock,
  rateLimitMock,
  getVacationModeMock,
  setVacationModeMock,
  queryD1Mock,
  getPaymentConfigMock,
  updatePaymentConfigMock,
  getBasePriceMock,
  getBundleTiersMock,
  getOwnerWhatsappMock,
  updateOwnerWhatsappMock,
  listCouponsMock,
  createCouponMock,
  updateCouponMock,
} = vi.hoisted(() => ({
  activateOrderMock: vi.fn(),
  cancelOrderMock: vi.fn(),
  reopenOrderMock: vi.fn(),
  rateLimitMock: vi.fn(),
  getVacationModeMock: vi.fn(),
  setVacationModeMock: vi.fn(),
  queryD1Mock: vi.fn(),
  getPaymentConfigMock: vi.fn(),
  updatePaymentConfigMock: vi.fn(),
  getBasePriceMock: vi.fn(),
  getBundleTiersMock: vi.fn(),
  getOwnerWhatsappMock: vi.fn(),
  updateOwnerWhatsappMock: vi.fn(),
  listCouponsMock: vi.fn(),
  createCouponMock: vi.fn(),
  updateCouponMock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
  bootstrapD1Schema: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/services/orderService', async () => {
  const actual = await vi.importActual<typeof import('@/lib/services/orderService')>(
    '@/lib/services/orderService'
  );
  return {
    activateOrder: activateOrderMock,
    cancelOrder: cancelOrderMock,
    reopenOrder: reopenOrderMock,
    escapeTelegramHtml: actual.escapeTelegramHtml,
  };
});
vi.mock('@/lib/services/vacationModeService', async () => {
  const actual = await vi.importActual<typeof import('@/lib/services/vacationModeService')>(
    '@/lib/services/vacationModeService'
  );
  return {
    ...actual,
    getVacationMode: getVacationModeMock,
    setVacationMode: setVacationModeMock,
  };
});
vi.mock('@/lib/services/paymentConfigService', () => ({
  getPaymentConfig: getPaymentConfigMock,
  updatePaymentConfig: updatePaymentConfigMock,
}));
vi.mock('@/lib/services/pricingConfigService', () => ({
  getBasePrice: getBasePriceMock,
  getBundleTiers: getBundleTiersMock,
  getOwnerWhatsapp: getOwnerWhatsappMock,
  updateOwnerWhatsapp: updateOwnerWhatsappMock,
}));
vi.mock('@/lib/services/couponService', () => ({
  listCoupons: listCouponsMock,
  createCoupon: createCouponMock,
  updateCoupon: updateCouponMock,
}));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: rateLimitMock }));

import { POST } from './route';

function makeWebhookRequest(callbackData: string, chatId = 99999) {
  return new NextRequest('http://localhost/api/telegram/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-telegram-bot-api-secret-token': 'secret-123',
    },
    body: JSON.stringify({
      callback_query: {
        id: 'cb-1',
        data: callbackData,
        message: {
          message_id: 42,
          text: 'Order ORD-1',
          chat: { id: chatId },
        },
      },
    }),
  });
}

function makeMessageRequest(text: string, chatId = 99999) {
  return new NextRequest('http://localhost/api/telegram/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-telegram-bot-api-secret-token': 'secret-123',
    },
    body: JSON.stringify({
      message: {
        message_id: 55,
        text,
        chat: { id: chatId },
      },
    }),
  });
}

describe('POST /api/telegram/webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    queryD1Mock.mockResolvedValue([]);
    vi.stubEnv('TELEGRAM_BOT_SECRET', 'secret-123');
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'bot-token');
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '99999');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('fail-closed (403) jika TELEGRAM_ADMIN_CHAT_ID kosong atau tidak diset (T-114)', async () => {
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '');

    const res = await POST(makeWebhookRequest('confirm_activate_ORD-1', 12345));

    expect(res.status).toBe(403);
    expect(activateOrderMock).not.toHaveBeenCalled();
  });

  it('menormalkan nomor WA lokal 08xx menjadi wa.me/62 saat cancel dan reopen (T-052)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    cancelOrderMock.mockResolvedValue({
      success: true,
      message: 'Dibatalkan',
      order: { id: 'ORD-1', buyer_whatsapp: '0812-3456-7890' },
    });

    const cancelRes = await POST(makeWebhookRequest('confirm_cancel_ORD-1'));
    expect(cancelRes.status).toBe(200);
    expect(cancelOrderMock).toHaveBeenCalledWith(
      'ORD-1',
      'Dibatalkan oleh Admin via Telegram. Jika pembayaran sudah masuk, pengembalian dana dilakukan manual.'
    );
    const editCancel = fetchMock.mock.calls.find(([url]) => String(url).includes('editMessageText'));
    expect(editCancel).toBeDefined();
    const cancelBody = String((editCancel?.[1] as RequestInit).body);
    expect(cancelBody).toContain('https://wa.me/6281234567890');
    expect(decodeURIComponent(cancelBody)).toContain('ORD-1');
    expect(cancelBody).toContain('STATUS: CANCELED');
    expect(cancelBody).toContain('Uang tidak dikembalikan otomatis');
    expect(cancelBody).not.toContain('REFUNDED');

    fetchMock.mockClear();
    reopenOrderMock.mockResolvedValue({
      success: true,
      message: 'Dibuka ulang',
      order: { id: 'ORD-1', buyer_whatsapp: '0812 3456 789' },
    });

    const reopenRes = await POST(makeWebhookRequest('confirm_reopen_ORD-1'));
    expect(reopenRes.status).toBe(200);
    const editReopen = fetchMock.mock.calls.find(([url]) => String(url).includes('editMessageText'));
    expect(editReopen).toBeDefined();
    expect(String((editReopen?.[1] as RequestInit).body)).toContain('https://wa.me/628123456789');
  });

  it('tap Buka Kembali hanya minta konfirmasi dan tidak langsung reopen', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const res = await POST(makeWebhookRequest('reopen_ORD-1'));
    expect(res.status).toBe(200);
    expect(reopenOrderMock).not.toHaveBeenCalled();

    const confirmMsg = fetchMock.mock.calls.find(([url]) => String(url).includes('sendMessage'));
    expect(confirmMsg).toBeDefined();
    const body = String((confirmMsg?.[1] as RequestInit).body);
    expect(body).toContain('Konfirmasi BUKA KEMBALI');
    expect(body).toContain('confirm_reopen_ORD-1');
    expect(body).toContain('Ya, Buka Kembali');
  });

  it('tap Batalkan Order hanya minta konfirmasi dan tidak menyebut refund otomatis', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const res = await POST(makeWebhookRequest('cancel_ORD-1'));
    expect(res.status).toBe(200);
    expect(cancelOrderMock).not.toHaveBeenCalled();

    const confirmMsg = fetchMock.mock.calls.find(([url]) => String(url).includes('sendMessage'));
    expect(confirmMsg).toBeDefined();
    const body = String((confirmMsg?.[1] as RequestInit).body);
    expect(body).toContain('Konfirmasi PEMBATALAN');
    expect(body).toContain('Uang tidak dikembalikan otomatis');
    expect(body).toContain('Ya, Batalkan Order');
    expect(body).not.toContain('Batalkan/Refund');
    expect(body).not.toContain('PEMBATALAN/REFUND');
  });

  it('mengaktifkan & mematikan Mode Cuti lewat perintah /cuti on dan /cuti off dari admin chat', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    setVacationModeMock.mockResolvedValueOnce({
      success: true,
      config: { enabled: true, message: 'Libur <25> Des' },
    });

    const onRes = await POST(makeMessageRequest('/cuti on Libur <25> Des'));
    expect(onRes.status).toBe(200);
    expect(setVacationModeMock).toHaveBeenCalledWith(true, 'Libur <25> Des');
    const sendOn = fetchMock.mock.calls.find(([url]) => String(url).includes('sendMessage'));
    expect(sendOn).toBeDefined();
    expect(String((sendOn?.[1] as RequestInit).body)).toContain('Libur &lt;25&gt; Des');
    expect(String((sendOn?.[1] as RequestInit).body)).toContain('vacation_off');

    fetchMock.mockClear();
    setVacationModeMock.mockResolvedValueOnce({
      success: true,
      config: { enabled: false, message: '' },
    });

    const offRes = await POST(makeMessageRequest('/cuti off'));
    expect(offRes.status).toBe(200);
    expect(setVacationModeMock).toHaveBeenCalledWith(false, '');
    const sendOff = fetchMock.mock.calls.find(([url]) => String(url).includes('sendMessage'));
    expect(String((sendOff?.[1] as RequestInit).body)).toContain('vacation_pick_date');
  });

  it('menolak /cuti dari chat selain admin dan fail-closed (403) jika TELEGRAM_ADMIN_CHAT_ID kosong', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const intruderRes = await POST(makeMessageRequest('/cuti on hacked', 12345));
    expect(intruderRes.status).toBe(200);
    expect(setVacationModeMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '');
    const noAdminRes = await POST(makeMessageRequest('/cuti on hacked', 99999));
    expect(noAdminRes.status).toBe(403);
    expect(setVacationModeMock).not.toHaveBeenCalled();
  });

  it('menampilkan 6 tombol Reply Keyboard saat /menu dan alur pilih tanggal Mode Cuti (preset & ketik sendiri)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const menuRes = await POST(makeMessageRequest('/menu'));
    expect(menuRes.status).toBe(200);
    const sendMenu = fetchMock.mock.calls.find(([url]) => String(url).includes('sendMessage'));
    const menuBody = String((sendMenu?.[1] as RequestInit).body);
    expect(menuBody).toContain('"is_persistent":true');
    expect(menuBody).toContain('📦 Order Pending');
    expect(menuBody).toContain('📊 Ringkasan Omzet');
    expect(menuBody).toContain('💰 Harga & Kupon');
    expect(menuBody).toContain('🩺 Status Website');
    expect(menuBody).toContain('🌴 Mode Cuti');
    expect(menuBody).toContain('⏸️ Pembayaran');

    // Klik tombol Mode Cuti → muncul inline pilih tanggal & cek status
    fetchMock.mockClear();
    getVacationModeMock.mockResolvedValueOnce({ enabled: false, message: '' });
    await POST(makeMessageRequest('🌴 Mode Cuti'));
    const cutiMsg = String(
      (fetchMock.mock.calls.find(([u]) => String(u).includes('sendMessage'))?.[1] as RequestInit)
        .body
    );
    expect(cutiMsg).toContain('vacation_pick_date');
    expect(cutiMsg).toContain('vacation_status');

    // Klik vacation_pick_date → muncul preset 3/7/14 hari & ketik sendiri
    fetchMock.mockClear();
    await POST(makeWebhookRequest('vacation_pick_date'));
    const pickerMsg = String(
      (fetchMock.mock.calls.find(([u]) => String(u).includes('editMessageText'))?.[1] as RequestInit)
        .body
    );
    expect(pickerMsg).toContain('vacation_on_days_7');
    expect(pickerMsg).toContain('vacation_custom_prompt');

    // Klik preset 7 hari → langsung publish dengan pesan tanggal
    fetchMock.mockClear();
    setVacationModeMock.mockResolvedValueOnce({
      success: true,
      config: { enabled: true, message: 'Aktif mulai 26 Des' },
    });
    await POST(makeWebhookRequest('vacation_on_days_7'));
    expect(setVacationModeMock).toHaveBeenCalledWith(
      true,
      expect.stringContaining('akan diaktifkan mulai')
    );

    // Simulasi state awaiting_vacation_message → admin kirim "28 Des 2026" → langsung publish
    fetchMock.mockClear();
    queryD1Mock.mockResolvedValueOnce([
      {
        value: JSON.stringify({
          action: 'awaiting_vacation_message',
          expiresAt: Date.now() + 60_000,
        }),
      },
    ]);
    setVacationModeMock.mockResolvedValueOnce({
      success: true,
      config: {
        enabled: true,
        message:
          'Saat ini kami sedang libur operasional sementara. Pesanan tetap bisa masuk dan akan diaktifkan mulai 28 Des 2026.',
      },
    });
    await POST(makeMessageRequest('28 Des 2026'));
    expect(setVacationModeMock).toHaveBeenCalledWith(
      true,
      expect.stringContaining('mulai 28 Des 2026.')
    );
  });

  it('memproses tombol Order Pending, Ringkasan Omzet, Harga & Kupon, Status Website, dan Pembayaran', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    // Order Pending
    queryD1Mock
      .mockResolvedValueOnce([]) // clear pending action
      .mockResolvedValueOnce([
        {
          id: 'ORD-99',
          buyer_name: 'Budi',
          buyer_whatsapp: '08123456789',
          desired_slug: 'budi-studio',
          amount: 199000,
          status: 'pending_verification',
          created_at: '2026-12-18T10:00:00.000Z',
        },
      ]);
    await POST(makeMessageRequest('📦 Order Pending'));
    expect(
      String(
        (fetchMock.mock.calls.find(([u]) => String(u).includes('sendMessage'))?.[1] as RequestInit)
          .body
      )
    ).toContain('ORD-99');

    // Harga & Kupon
    fetchMock.mockClear();
    getBasePriceMock.mockResolvedValueOnce(199000);
    getBundleTiersMock.mockResolvedValueOnce([{ minItems: 2, percent: 15 }]);
    getOwnerWhatsappMock.mockResolvedValueOnce('6281234567890');
    listCouponsMock.mockResolvedValueOnce([]);
    await POST(makeMessageRequest('💰 Harga & Kupon'));
    expect(
      String(
        (fetchMock.mock.calls.find(([u]) => String(u).includes('sendMessage'))?.[1] as RequestInit)
          .body
      )
    ).toContain('6281234567890');

    // Jeda Pembayaran via callback
    fetchMock.mockClear();
    updatePaymentConfigMock.mockResolvedValueOnce({ success: true });
    getPaymentConfigMock.mockResolvedValueOnce({ isActive: false });
    await POST(makeWebhookRequest('payment_pause'));
    expect(updatePaymentConfigMock).toHaveBeenCalledWith({ isActive: false });
    expect(
      String(
        (fetchMock.mock.calls.find(([u]) => String(u).includes('editMessageText'))?.[1] as RequestInit)
          .body
      )
    ).toContain('payment_resume');
  });

  it('mendukung pembuatan kupon custom via /kupon, input interaktif, dan toggle aktif/nonaktif', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    // 1. /kupon LAUNCH20 20% 10
    createCouponMock.mockResolvedValueOnce({
      success: true,
      coupon: {
        id: 'cpn-1',
        code: 'LAUNCH20',
        kind: 'percent',
        value: 20,
        max_redemptions: 10,
      },
    });
    const res1 = await POST(makeMessageRequest('/kupon LAUNCH20 20% 10'));
    expect(res1.status).toBe(200);
    expect(createCouponMock).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'LAUNCH20',
        kind: 'percent',
        value: 20,
        maxRedemptions: 10,
        isActive: true,
      })
    );

    // 2. Input interaktif setelah klik coupon_create_prompt (fixed rupiah)
    fetchMock.mockClear();
    queryD1Mock.mockResolvedValueOnce([
      {
        value: JSON.stringify({
          action: 'awaiting_coupon_input',
          expiresAt: Date.now() + 60_000,
        }),
      },
    ]);
    createCouponMock.mockResolvedValueOnce({
      success: true,
      coupon: {
        id: 'cpn-2',
        code: 'HEMAT50K',
        kind: 'fixed',
        value: 50000,
        max_redemptions: 5,
      },
    });
    const res2 = await POST(makeMessageRequest('HEMAT50K 50000 5'));
    expect(res2.status).toBe(200);
    expect(createCouponMock).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'HEMAT50K',
        kind: 'fixed',
        value: 50000,
        maxRedemptions: 5,
      })
    );

    // 3. Toggle nonaktif kupon via callback coupon_toggle_cpn-1
    fetchMock.mockClear();
    listCouponsMock
      .mockResolvedValueOnce([
        {
          id: 'cpn-1',
          code: 'LAUNCH20',
          kind: 'percent',
          value: 20,
          min_subtotal: 0,
          max_discount: null,
          applies_to: null,
          starts_at: null,
          ends_at: null,
          max_redemptions: 10,
          max_per_email: null,
          is_active: 1,
          note: null,
          archived_at: null,
          redeemed_count: 0,
          discount_total: 0,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'cpn-1',
          code: 'LAUNCH20',
          kind: 'percent',
          value: 20,
          min_subtotal: 0,
          max_discount: null,
          applies_to: null,
          starts_at: null,
          ends_at: null,
          max_redemptions: 10,
          max_per_email: null,
          is_active: 0,
          note: null,
          archived_at: null,
          redeemed_count: 0,
          discount_total: 0,
        },
      ]);
    updateCouponMock.mockResolvedValueOnce({ success: true });
    const res3 = await POST(makeWebhookRequest('coupon_toggle_cpn-1'));
    expect(res3.status).toBe(200);
    expect(updateCouponMock).toHaveBeenCalledWith(
      'cpn-1',
      expect.objectContaining({ code: 'LAUNCH20', isActive: false })
    );
  });
});
