import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  queryD1Mock,
  expireOrderMock,
  verifyTokenMock,
  validateAdminMock,
  getPaymentConfigMock,
  convertQRISMock,
  validateQRISMock,
  enforceRateLimitMock,
} = vi.hoisted(() => ({
  queryD1Mock: vi.fn(),
  expireOrderMock: vi.fn(),
  verifyTokenMock: vi.fn(),
  validateAdminMock: vi.fn(),
  getPaymentConfigMock: vi.fn(),
  convertQRISMock: vi.fn(),
  validateQRISMock: vi.fn(),
  enforceRateLimitMock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({ queryD1: queryD1Mock }));
vi.mock('@/lib/services/orderService', () => ({
  expireOrderIfStale: expireOrderMock,
  verifyOrderAccessToken: verifyTokenMock,
}));
vi.mock('@/lib/auth', () => ({ validateAdminRequest: validateAdminMock }));
vi.mock('@/lib/services/paymentConfigService', () => ({ getPaymentConfig: getPaymentConfigMock }));
vi.mock('@/lib/billing/qris', () => ({
  convertStaticQRISToDynamic: convertQRISMock,
  validateStaticMerchantQRIS: validateQRISMock,
}));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: enforceRateLimitMock }));

import { GET } from './route';

const ORDER_ID = 'ORD-20261216-QRIS1';
const ctx = { params: Promise.resolve({ orderId: ORDER_ID }) };

describe('GET /api/billing/orders/[orderId]/qris', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceRateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    validateAdminMock.mockResolvedValue(false);
    verifyTokenMock.mockResolvedValue(true);
    expireOrderMock.mockResolvedValue(undefined);
    validateQRISMock.mockReturnValue({ valid: true });
    convertQRISMock.mockReturnValue('000201010212...');
  });

  it('mengembalikan 429 saat rate limit tercapai', async () => {
    enforceRateLimitMock.mockResolvedValueOnce({ allowed: false, retryAfter: 30 });

    const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}/qris?token=abc`);
    const res = await GET(req, ctx);

    expect(res.status).toBe(429);
  });

  it('mengembalikan 401 saat bukan admin dan token tidak valid', async () => {
    verifyTokenMock.mockResolvedValueOnce(false);

    const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}/qris?token=bad`);
    const res = await GET(req, ctx);

    expect(res.status).toBe(401);
    expect(expireOrderMock).not.toHaveBeenCalled();
  });

  it('mengembalikan 404 saat order tidak ditemukan', async () => {
    queryD1Mock.mockResolvedValueOnce([]);

    const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}/qris?token=valid`);
    const res = await GET(req, ctx);

    expect(res.status).toBe(404);
    expect(expireOrderMock).toHaveBeenCalledWith(ORDER_ID);
  });

  it('mengembalikan enabled: false saat status order sudah dibayar/aktif', async () => {
    queryD1Mock.mockResolvedValueOnce([
      { id: ORDER_ID, amount: 199001, status: 'activated' },
    ]);

    const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}/qris?token=valid`);
    const res = await GET(req, ctx);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      enabled: false,
      reason: 'Order ini tidak dalam status pembayaran',
    });
  });

  it('mengembalikan payload QRIS dinamis saat akun aktif tersedia dan memilih accountId query', async () => {
    queryD1Mock.mockResolvedValueOnce([
      { id: ORDER_ID, amount: 199001, status: 'pending_payment' },
    ]);
    getPaymentConfigMock.mockResolvedValueOnce({
      isActive: true,
      qrisDynamicEnabled: true,
      qrisAccounts: [
        { id: 'acc-1', label: 'BCA', isActive: true, staticPayload: '000201-bca', imageUrl: '/bca.png' },
        { id: 'acc-2', label: 'Mandiri', isActive: true, staticPayload: '000201-mdr', imageUrl: '/mdr.png' },
        { id: 'acc-off', label: 'Off', isActive: false, staticPayload: '000201-off', imageUrl: '/off.png' },
      ],
    });
    convertQRISMock.mockImplementation((payload: string, amount: number) => `${payload}#${amount}`);

    const req = new NextRequest(
      `http://localhost/api/billing/orders/${ORDER_ID}/qris?token=valid&accountId=acc-2`
    );
    const res = await GET(req, ctx);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.enabled).toBe(true);
    expect(body.selectedAccountId).toBe('acc-2');
    expect(body.qrisPayload).toBe('000201-mdr#199001');
    expect(body.amount).toBe(199001);
    expect(body.accounts).toHaveLength(2);
  });
});
