import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getPublicPaymentInfoMock, getBasePriceMock, getBundleTiersMock } = vi.hoisted(() => ({
  getPublicPaymentInfoMock: vi.fn(),
  getBasePriceMock: vi.fn(),
  getBundleTiersMock: vi.fn(),
}));

vi.mock('@/lib/services/paymentConfigService', () => ({
  getPublicPaymentInfo: getPublicPaymentInfoMock,
}));
vi.mock('@/lib/services/pricingConfigService', () => ({
  getBasePrice: getBasePriceMock,
  getBundleTiers: getBundleTiersMock,
}));

import { GET } from './route';

describe('GET /api/billing/payment-info', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mengembalikan basePrice, bundleTiers, dan info pembayaran (T-049)', async () => {
    getPublicPaymentInfoMock.mockResolvedValue({
      qrisImageUrl: '',
      bankName: 'BCA',
      bankAccountNumber: '123',
      bankAccountName: 'Owner',
      paymentInstructions: 'Transfer',
      verificationHours: '08-22',
      adminWhatsapp: '6281234567890',
      isActive: true,
    });
    getBasePriceMock.mockResolvedValue(249000);
    getBundleTiersMock.mockResolvedValue([
      { minItems: 2, percent: 12 },
      { minItems: 3, percent: 20 },
    ]);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.basePrice).toBe(249000);
    expect(body.bundleTiers).toEqual([
      { minItems: 2, percent: 12 },
      { minItems: 3, percent: 20 },
    ]);
    expect(body.adminWhatsapp).toBe('6281234567890');
  });
});
