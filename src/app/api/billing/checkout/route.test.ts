import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  createOrderMock,
  generateSlugFromNameMock,
  validateBuyerIdentityMock,
  isSlugAvailableMock,
  validateSlugFormatMock,
  bootstrapMock,
  enforceRateLimitMock,
  checkDataRateLimitMock,
  getPublicBaseUrlMock,
} = vi.hoisted(() => ({
  createOrderMock: vi.fn(),
  generateSlugFromNameMock: vi.fn(),
  validateBuyerIdentityMock: vi.fn(),
  isSlugAvailableMock: vi.fn(),
  validateSlugFormatMock: vi.fn(),
  bootstrapMock: vi.fn(),
  enforceRateLimitMock: vi.fn(),
  checkDataRateLimitMock: vi.fn(),
  getPublicBaseUrlMock: vi.fn(),
}));

vi.mock('@/lib/services/orderService', () => ({
  createOrder: createOrderMock,
  generateSlugFromName: generateSlugFromNameMock,
  validateBuyerIdentity: validateBuyerIdentityMock,
}));
vi.mock('@/lib/services/slugService', () => ({
  isSlugAvailable: isSlugAvailableMock,
  validateSlugFormat: validateSlugFormatMock,
}));
vi.mock('@/lib/cloudflareD1', () => ({
  bootstrapD1Schema: bootstrapMock,
}));
vi.mock('@/lib/security/request', () => ({
  enforceRequestRateLimit: enforceRateLimitMock,
}));
vi.mock('@/lib/dataRateLimit', () => ({
  checkDataRateLimit: checkDataRateLimitMock,
}));
vi.mock('@/lib/constants', () => ({
  getPublicBaseUrl: getPublicBaseUrlMock,
}));

import { GET, POST } from './route';

describe('/api/billing/checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceRateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    checkDataRateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    bootstrapMock.mockResolvedValue(undefined);
    getPublicBaseUrlMock.mockReturnValue('https://makeitbetter.my.id');
    validateBuyerIdentityMock.mockReturnValue(null);
    generateSlugFromNameMock.mockReturnValue('budi-studio');
    validateSlugFormatMock.mockReturnValue({ valid: true, normalizedSlug: 'budi-studio' });
    isSlugAvailableMock.mockResolvedValue(true);
  });

  describe('GET', () => {
    it('mengembalikan 429 saat rate limit terlampaui', async () => {
      enforceRateLimitMock.mockResolvedValueOnce({ allowed: false, retryAfter: 120 });

      const req = new NextRequest('http://localhost/api/billing/checkout?slug=budi');
      const res = await GET(req);
      const body = await res.json();

      expect(res.status).toBe(429);
      expect(body.retryAfter).toBe(120);
    });

    it('mengembalikan 400 bila parameter slug kosong', async () => {
      const req = new NextRequest('http://localhost/api/billing/checkout');
      const res = await GET(req);

      expect(res.status).toBe(400);
    });

    it('mengembalikan available: false bila format slug tidak valid', async () => {
      validateSlugFormatMock.mockReturnValueOnce({ valid: false, reason: 'Format slug salah' });

      const req = new NextRequest('http://localhost/api/billing/checkout?slug=A!');
      const res = await GET(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.available).toBe(false);
      expect(body.reason).toBe('Format slug salah');
      expect(isSlugAvailableMock).not.toHaveBeenCalled();
    });

    it('mengembalikan ketersediaan slug yang valid', async () => {
      const req = new NextRequest('http://localhost/api/billing/checkout?slug=budi-studio');
      const res = await GET(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({
        available: true,
        slug: 'budi-studio',
        reason: 'Slug tersedia',
      });
    });
  });

  describe('POST', () => {
    it('menolak request cross-origin dengan 403', async () => {
      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: {
          host: 'makeitbetter.my.id',
          origin: 'https://evil.example',
        },
        body: JSON.stringify({}),
      });

      const res = await POST(req);
      expect(res.status).toBe(403);
      expect(createOrderMock).not.toHaveBeenCalled();
    });

    it('mengembalikan 400 saat S&K belum disetujui (T-096)', async () => {
      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: 'Budi',
          buyerEmail: 'budi@example.com',
          buyerWhatsapp: '08123456789',
          termsAccepted: false,
        }),
      });

      const res = await POST(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain('Syarat & Ketentuan');
      expect(createOrderMock).not.toHaveBeenCalled();
    });

    it('mengembalikan 400 saat identitas buyer tidak valid', async () => {
      validateBuyerIdentityMock.mockReturnValueOnce('Email tidak valid');

      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: 'Budi',
          buyerEmail: 'bad',
          buyerWhatsapp: '0812',
          termsAccepted: true,
        }),
      });

      const res = await POST(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toBe('Email tidak valid');
    });

    it('mengembalikan 400 saat templateIds array kosong', async () => {
      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: 'Budi',
          buyerEmail: 'budi@example.com',
          buyerWhatsapp: '08123456789',
          templateIds: ['  '],
          termsAccepted: true,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
      expect(createOrderMock).not.toHaveBeenCalled();
    });

    it('mengembalikan 429 bila batas pesanan per email tercapai', async () => {
      checkDataRateLimitMock.mockResolvedValueOnce({ allowed: false, retryAfter: 3600 });

      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: 'Budi',
          buyerEmail: 'budi@example.com',
          buyerWhatsapp: '08123456789',
          termsAccepted: true,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(429);
      expect(checkDataRateLimitMock).toHaveBeenCalledWith(
        'billing_checkout_email:budi@example.com',
        5,
        3_600_000,
        86_400_000,
        { record: false }
      );
      expect(createOrderMock).not.toHaveBeenCalled();
    });

    it('tidak mencatat kuota email saat createOrder gagal', async () => {
      createOrderMock.mockResolvedValueOnce({ success: false, error: 'Slug sudah dipakai' });

      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: 'Budi',
          buyerEmail: 'budi@example.com',
          buyerWhatsapp: '08123456789',
          desiredSlug: 'budi',
          templateIds: ['os-desktop'],
          termsAccepted: true,
        }),
      });

      const res = await POST(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toBe('Slug sudah dipakai');
      expect(checkDataRateLimitMock).toHaveBeenCalledTimes(1);
    });

    it('membuat order dan mencatat kuota email saat berhasil', async () => {
      createOrderMock.mockResolvedValueOnce({
        success: true,
        order: { id: 'ORD-123', amount: 199001 },
        accessToken: 'tok-abc',
      });

      const req = new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: {
          host: 'makeitbetter.my.id',
          origin: 'https://makeitbetter.my.id',
        },
        body: JSON.stringify({
          buyerName: 'Budi',
          buyerEmail: 'Budi@example.com',
          buyerWhatsapp: '08123456789',
          templateIds: ['os-desktop', 'leafthrough'],
          couponCode: 'HEMAT10',
          termsAccepted: true,
        }),
      });

      const res = await POST(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.redirectUrl).toBe('/orders/ORD-123?token=tok-abc');
      expect(bootstrapMock).toHaveBeenCalledTimes(1);
      expect(createOrderMock).toHaveBeenCalledWith(
        expect.objectContaining({
          buyerEmail: 'Budi@example.com',
          desiredSlug: 'budi-studio',
          templateIds: ['os-desktop', 'leafthrough'],
          couponCode: 'HEMAT10',
          termsAcceptedAt: expect.any(String),
        }),
        expect.objectContaining({ APP_BASE_URL: 'https://makeitbetter.my.id' })
      );
      expect(checkDataRateLimitMock).toHaveBeenCalledTimes(2);
    });
  });
});
