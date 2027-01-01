import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  enforceRequestRateLimitMock,
  checkDataRateLimitMock,
  bootstrapD1SchemaMock,
  queryD1Mock,
  createOrderMock,
} = vi.hoisted(() => ({
  enforceRequestRateLimitMock: vi.fn(),
  checkDataRateLimitMock: vi.fn(),
  bootstrapD1SchemaMock: vi.fn(),
  queryD1Mock: vi.fn(),
  createOrderMock: vi.fn(),
}));

vi.mock('@/lib/security/request', () => ({
  enforceRequestRateLimit: enforceRequestRateLimitMock,
  getClientIP: () => '203.0.113.10',
}));

vi.mock('@/lib/dataRateLimit', () => ({
  checkDataRateLimit: checkDataRateLimitMock,
}));

vi.mock('@/lib/cloudflareD1', () => ({
  bootstrapD1Schema: bootstrapD1SchemaMock,
  queryD1: queryD1Mock,
}));

vi.mock('@/lib/services/orderService', () => ({
  createOrder: createOrderMock,
  generateSlugFromName: (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  validateBuyerIdentity: () => null,
}));

import { GET, POST } from './route';

function makeCheckoutRequest(body: unknown) {
  return new NextRequest('https://makeitbetter.my.id/api/billing/checkout', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'makeitbetter.my.id',
      origin: 'https://makeitbetter.my.id',
    },
    body: JSON.stringify(body),
  });
}

const VALID_PAYLOAD = {
  buyerName: 'Budi Studio',
  buyerEmail: 'budi@example.com',
  buyerWhatsapp: '0812-3456-7890',
  desiredSlug: 'budi-studio',
  templateIds: ['os-desktop'],
  termsAccepted: true,
  mib_hp_code: '',
  formElapsedMs: 6500,
};

describe('POST /api/billing/checkout anti-spam guards', () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('STOREFRONT', 'true');
    delete process.env.TURNSTILE_SECRET_KEY;
    enforceRequestRateLimitMock.mockResolvedValue({ allowed: true });
    checkDataRateLimitMock.mockResolvedValue({ allowed: true });
    bootstrapD1SchemaMock.mockResolvedValue(undefined);
    queryD1Mock.mockResolvedValue([]);
    createOrderMock.mockResolvedValue({
      success: true,
      order: { id: 'ORD-20261217-ABC123' },
      accessToken: 'tok-123',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    if (originalSecret === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY;
    } else {
      process.env.TURNSTILE_SECRET_KEY = originalSecret;
    }
  });

  it('membalas 404 pada deployment non-storefront (defense-in-depth)', async () => {
    vi.stubEnv('STOREFRONT', 'false');
    const postRes = await POST(makeCheckoutRequest(VALID_PAYLOAD));
    expect(postRes.status).toBe(404);
    const getRes = await GET(
      new NextRequest('https://client.workers.dev/api/billing/checkout?slug=abc')
    );
    expect(getRes.status).toBe(404);
  });

  it('menolak payload JSON null atau array dengan 400 (tidak 500)', async () => {
    expect((await POST(makeCheckoutRequest(null))).status).toBe(400);
    expect((await POST(makeCheckoutRequest(['bad']))).status).toBe(400);
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('menolak bot yang mengisi honeypot sebelum menyentuh D1 atau createOrder', async () => {
    const res = await POST(
      makeCheckoutRequest({ ...VALID_PAYLOAD, mib_hp_code: 'http://spam-bot.invalid' })
    );
    expect(res.status).toBe(400);
    expect(createOrderMock).not.toHaveBeenCalled();
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('menolak submit super cepat (< 2000 ms) dengan status 429', async () => {
    const res = await POST(makeCheckoutRequest({ ...VALID_PAYLOAD, formElapsedMs: 300 }));
    expect(res.status).toBe(429);
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('menolak submit tanpa formElapsedMs dengan status 429', async () => {
    const withoutElapsed = { ...VALID_PAYLOAD };
    delete (withoutElapsed as { formElapsedMs?: number }).formElapsedMs;
    const res = await POST(makeCheckoutRequest(withoutElapsed));
    expect(res.status).toBe(429);
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('menolak saat TURNSTILE_SECRET_KEY aktif tapi token tidak valid', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'secret-live';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: false }),
      })
    );

    const res = await POST(makeCheckoutRequest({ ...VALID_PAYLOAD, turnstileToken: 'bad-tok' }));
    expect(res.status).toBe(400);
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('menolak pembeli yang masih punya 2 order aktif belum selesai (email/WA sama)', async () => {
    queryD1Mock.mockResolvedValueOnce([{ id: 'ORD-1' }, { id: 'ORD-2' }]);

    const res = await POST(makeCheckoutRequest(VALID_PAYLOAD));
    expect(res.status).toBe(429);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain('2 pesanan yang belum dibayar');
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('meneruskan WA kanonik ke createOrder dan mencatat rate limit email & WA', async () => {
    const res = await POST(makeCheckoutRequest(VALID_PAYLOAD));
    expect(res.status).toBe(200);
    expect(createOrderMock).toHaveBeenCalledTimes(1);
    const [orderInput] = createOrderMock.mock.calls[0] as [{ buyerWhatsapp: string }];
    expect(orderInput.buyerWhatsapp).toBe('6281234567890');
    const recordedKeys = checkDataRateLimitMock.mock.calls
      .filter((call) => call[4]?.record !== false)
      .map((call) => call[0]);
    expect(recordedKeys).toContain('billing_checkout_email:budi@example.com');
    expect(recordedKeys).toContain('billing_checkout_wa:6281234567890');
  });
});
