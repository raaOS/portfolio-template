import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  bootstrapMock,
  enforceRateLimitMock,
  getBasePriceMock,
  getBundleTiersMock,
  evaluateCouponMock,
  computeQuoteMock,
  getTemplateMock,
} = vi.hoisted(() => ({
  bootstrapMock: vi.fn(),
  enforceRateLimitMock: vi.fn(),
  getBasePriceMock: vi.fn(),
  getBundleTiersMock: vi.fn(),
  evaluateCouponMock: vi.fn(),
  computeQuoteMock: vi.fn(),
  getTemplateMock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({ bootstrapD1Schema: bootstrapMock }));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: enforceRateLimitMock }));
vi.mock('@/lib/services/pricingConfigService', () => ({
  getBasePrice: getBasePriceMock,
  getBundleTiers: getBundleTiersMock,
}));
vi.mock('@/lib/services/couponService', () => ({ evaluateCoupon: evaluateCouponMock }));
vi.mock('@/lib/services/checkoutPricing', () => ({ computeQuote: computeQuoteMock }));
vi.mock('@/lib/templates/registry', () => ({
  TEMPLATES: [
    { id: 'os-desktop', name: 'OS Desktop', description: 'OS' },
    { id: 'leafthrough', name: 'LeafThrough', description: 'Mag' },
    { id: 'unlisted', name: 'Unlisted', description: 'Off', orderable: false },
  ],
  getTemplate: getTemplateMock,
}));

import { POST } from './route';

describe('POST /api/billing/quote', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bootstrapMock.mockResolvedValue(undefined);
    enforceRateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    getBasePriceMock.mockResolvedValue(200_000);
    getBundleTiersMock.mockResolvedValue([{ minItems: 2, percent: 10 }]);
    getTemplateMock.mockImplementation((id: string) => {
      if (id === 'os-desktop') return { id: 'os-desktop', name: 'OS Desktop', orderable: true };
      if (id === 'leafthrough') return { id: 'leafthrough', name: 'LeafThrough', orderable: true };
      if (id === 'unlisted') return { id: 'unlisted', name: 'Unlisted', orderable: false };
      return undefined;
    });
  });

  it('mengembalikan 429 saat rate limit tercapai', async () => {
    enforceRateLimitMock.mockResolvedValueOnce({ allowed: false, retryAfter: 60 });

    const req = new NextRequest('http://localhost/api/billing/quote', {
      method: 'POST',
      body: JSON.stringify({ templateIds: ['os-desktop'] }),
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it('mengembalikan 400 saat templateIds kosong atau template tidak dikenal', async () => {
    const emptyReq = new NextRequest('http://localhost/api/billing/quote', {
      method: 'POST',
      body: JSON.stringify({ templateIds: [] }),
    });
    expect((await POST(emptyReq)).status).toBe(400);

    const unknownReq = new NextRequest('http://localhost/api/billing/quote', {
      method: 'POST',
      body: JSON.stringify({ templateIds: ['unknown-tpl'] }),
    });
    expect((await POST(unknownReq)).status).toBe(400);
  });

  it('menolak template dengan orderable: false (400)', async () => {
    const req = new NextRequest('http://localhost/api/billing/quote', {
      method: 'POST',
      body: JSON.stringify({ templateIds: ['unlisted'] }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toContain('tidak dijual');
  });

  it('menghitung quote multi-template dan menyertakan pesan kupon jika kupon tidak berlaku', async () => {
    evaluateCouponMock.mockResolvedValueOnce({
      usable: false,
      reason: 'Kupon sudah kedaluwarsa.',
    });
    computeQuoteMock.mockReturnValueOnce({
      items: [
        { templateId: 'os-desktop', listPrice: 200_000, discount: 20_000, finalPrice: 180_000 },
        { templateId: 'leafthrough', listPrice: 200_000, discount: 20_000, finalPrice: 180_000 },
      ],
      itemCount: 2,
      subtotal: 400_000,
      bundlePercent: 10,
      bundleDiscount: 40_000,
      couponDiscount: 0,
      appliedDiscount: 40_000,
      appliedSource: 'bundle',
      total: 360_000,
    });

    const req = new NextRequest('http://localhost/api/billing/quote', {
      method: 'POST',
      body: JSON.stringify({
        templateIds: ['os-desktop', 'os-desktop', 'leafthrough'],
        couponCode: 'EXPIRED',
      }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.itemCount).toBe(2);
    expect(body.bundleDiscount).toBe(40_000);
    expect(body.total).toBe(360_000);
    expect(body.couponCode).toBeNull();
    expect(body.couponMessage).toBe('Kupon sudah kedaluwarsa.');
  });

  it('menerapkan diskon kupon ketika kupon valid menang', async () => {
    evaluateCouponMock.mockResolvedValueOnce({
      usable: true,
      rule: { code: 'PROMO50', type: 'fixed', value: 50_000 },
    });
    computeQuoteMock.mockReturnValueOnce({
      items: [{ templateId: 'os-desktop', listPrice: 200_000, discount: 50_000, finalPrice: 150_000 }],
      itemCount: 1,
      subtotal: 200_000,
      bundlePercent: 0,
      bundleDiscount: 0,
      couponDiscount: 50_000,
      appliedDiscount: 50_000,
      appliedSource: 'coupon',
      total: 150_000,
    });

    const req = new NextRequest('http://localhost/api/billing/quote', {
      method: 'POST',
      body: JSON.stringify({ templateIds: ['os-desktop'], couponCode: 'PROMO50' }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(getBundleTiersMock).not.toHaveBeenCalled();
    expect(body.couponCode).toBe('PROMO50');
    expect(body.total).toBe(150_000);
    expect(body.couponMessage).toBeNull();
  });
});
