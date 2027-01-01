import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryD1Mock } = vi.hoisted(() => ({
  queryD1Mock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
}));

vi.mock('@/lib/services/orderService', () => ({
  escapeTelegramHtml: (value: string) => value,
}));

import { detectQrisPayment } from './qrisDetectService';

const BASE_INPUT = {
  packageName: 'com.shopeepay.merchant.id',
  title: 'Shopee Partner',
  text: 'Pembayaran QRIS masuk Rp199.247',
  postedAt: '2026-12-25T06:00:00.000Z',
};

describe('detectQrisPayment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '');
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '');
    vi.stubEnv('NOTIFICATION_PROVIDER', '');
    vi.stubEnv('NOTIFICATION_API_KEY', '');
    vi.stubEnv('NOTIFICATION_DEFAULT_FROM', '');
  });

  it('menolak paket selain Shopee Partner', async () => {
    const outcome = await detectQrisPayment({
      ...BASE_INPUT,
      packageName: 'com.other.app',
    });
    expect(outcome.result).toBe('ignored_package');
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('mencocokkan tepat satu order pending dan memindah ke waiting_verification', async () => {
    queryD1Mock
      .mockResolvedValueOnce([]) // fingerprint
      .mockResolvedValueOnce([
        {
          id: 'ORD-A',
          desired_slug: 'andi',
          buyer_name: 'Andi',
          amount: 199247,
          status: 'pending_payment',
        },
      ])
      .mockResolvedValueOnce([]) // expired
      .mockResolvedValueOnce([{ id: 'ORD-A' }]) // update pending
      .mockResolvedValueOnce([]); // insert event

    const outcome = await detectQrisPayment(BASE_INPUT);
    expect(outcome.result).toBe('matched');
    expect(outcome.orderId).toBe('ORD-A');
    const updateSql = String(queryD1Mock.mock.calls[3]?.[0] || '');
    expect(updateSql).toContain("status = 'waiting_verification'");
    expect(updateSql).not.toContain("'activated'");
  });

  it('tidak menebak jika ada order expired dengan nominal sama', async () => {
    queryD1Mock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: 'ORD-C', amount: 199247, status: 'pending_payment', desired_slug: 'c', buyer_name: 'C' },
      ])
      .mockResolvedValueOnce([{ id: 'ORD-A', amount: 199247, status: 'expired' }])
      .mockResolvedValueOnce([]);

    const outcome = await detectQrisPayment(BASE_INPUT);
    expect(outcome.result).toBe('ambiguous');
    const sqls = queryD1Mock.mock.calls.map(([sql]) => String(sql));
    expect(sqls.some((sql) => sql.includes("status = 'waiting_verification'"))).toBe(false);
  });

  it('mengembalikan duplicate jika fingerprint sudah ada', async () => {
    queryD1Mock.mockResolvedValueOnce([
      { result: 'matched', order_id: 'ORD-A', amount: 199247 },
    ]);
    const outcome = await detectQrisPayment(BASE_INPUT);
    expect(outcome.result).toBe('duplicate');
    expect(outcome.orderId).toBe('ORD-A');
  });

  it('mengabari pembeli via email sekali saat QRIS pertama kali terdeteksi', async () => {
    vi.stubEnv('NOTIFICATION_PROVIDER', 'resend');
    vi.stubEnv('NOTIFICATION_API_KEY', 're_test_key');
    vi.stubEnv('NOTIFICATION_DEFAULT_FROM', 'halo@example.com');
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    queryD1Mock
      .mockResolvedValueOnce([]) // fingerprint
      .mockResolvedValueOnce([
        {
          id: 'ORD-A',
          desired_slug: 'andi',
          buyer_name: 'Andi',
          buyer_email: 'andi@test.com',
          amount: 199247,
          is_test: 0,
          status: 'pending_payment',
        },
      ])
      .mockResolvedValueOnce([]) // expired
      .mockResolvedValueOnce([{ id: 'ORD-A' }]) // update pending
      .mockResolvedValueOnce([]); // insert event

    const outcome = await detectQrisPayment(BASE_INPUT);

    expect(outcome.result).toBe('matched');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails');
    const payload = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(payload.to).toBe('andi@test.com');
    expect(payload.subject).toContain('Pembayaran Sedang Dicek');
    expect(payload.text).toContain('QRIS Anda terdeteksi');
    expect(payload.text).toContain('Jangan bayar ulang');
  });

  it('tidak mengirim ulang notifikasi pembeli jika order sudah waiting_verification', async () => {
    vi.stubEnv('NOTIFICATION_PROVIDER', 'resend');
    vi.stubEnv('NOTIFICATION_API_KEY', 're_test_key');
    vi.stubEnv('NOTIFICATION_DEFAULT_FROM', 'halo@example.com');
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    queryD1Mock
      .mockResolvedValueOnce([]) // fingerprint
      .mockResolvedValueOnce([
        {
          id: 'ORD-W',
          desired_slug: 'w',
          buyer_name: 'W',
          buyer_email: 'w@test.com',
          amount: 199247,
          status: 'waiting_verification',
        },
      ])
      .mockResolvedValueOnce([]) // expired
      .mockResolvedValueOnce([]) // update qris_detected_at
      .mockResolvedValueOnce([]); // insert event

    const outcome = await detectQrisPayment(BASE_INPUT);

    expect(outcome.result).toBe('matched');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('resend'))).toBe(false);
  });

  it('tidak spam Telegram jika QRIS sudah pernah terdeteksi pada order yang sama', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'tg_test_token');
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '12345');
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    queryD1Mock
      .mockResolvedValueOnce([]) // fingerprint
      .mockResolvedValueOnce([
        {
          id: 'ORD-W',
          desired_slug: 'w',
          buyer_name: 'W',
          buyer_email: 'w@test.com',
          amount: 199247,
          status: 'waiting_verification',
          qris_detected_at: '2026-12-31T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]) // expired
      .mockResolvedValueOnce([]) // update qris_detected_at
      .mockResolvedValueOnce([]); // insert event

    const outcome = await detectQrisPayment(BASE_INPUT);

    expect(outcome.result).toBe('matched');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('telegram'))).toBe(false);
  });

  it('mengirim Telegram sekali saat QRIS pertama cocok ke order yang sudah waiting_verification', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'tg_test_token');
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '12345');
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    queryD1Mock
      .mockResolvedValueOnce([]) // fingerprint
      .mockResolvedValueOnce([
        {
          id: 'ORD-W',
          desired_slug: 'w',
          buyer_name: 'W',
          buyer_email: 'w@test.com',
          amount: 199247,
          status: 'waiting_verification',
          qris_detected_at: null,
        },
      ])
      .mockResolvedValueOnce([]) // expired
      .mockResolvedValueOnce([]) // update qris_detected_at
      .mockResolvedValueOnce([]); // insert event

    const outcome = await detectQrisPayment(BASE_INPUT);

    expect(outcome.result).toBe('matched');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('telegram'))).toBe(true);
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('resend'))).toBe(false);
  });
});
