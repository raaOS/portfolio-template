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
});
