import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { detectMock, bootstrapMock, rateLimitMock, ownerModeMock } = vi.hoisted(() => ({
  detectMock: vi.fn(),
  bootstrapMock: vi.fn(),
  rateLimitMock: vi.fn(),
  ownerModeMock: vi.fn(),
}));

vi.mock('@/lib/ownerMode', () => ({ requireOwnerMode: ownerModeMock }));
vi.mock('@/lib/cloudflareD1', () => ({ bootstrapD1Schema: bootstrapMock }));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: rateLimitMock }));
vi.mock('@/lib/services/qrisDetectService', () => ({ detectQrisPayment: detectMock }));

import { POST } from './route';

function buildRequest(secret?: string, body?: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/billing/qris-detect', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(secret ? { 'x-qris-detect-secret': secret } : {}),
    },
    body: JSON.stringify(
      body ?? {
        packageName: 'com.shopeepay.merchant.id',
        title: 'Shopee Partner',
        text: 'Rp199.247',
        postedAt: '2026-12-25T06:00:00.000Z',
      }
    ),
  });
}

describe('POST /api/billing/qris-detect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ownerModeMock.mockReturnValue(null);
    rateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    bootstrapMock.mockResolvedValue(undefined);
    vi.stubEnv('QRIS_DETECT_SECRET', 'detect-secret');
    vi.stubEnv('OWNER_MODE', 'true');
  });

  it('404 jika owner mode mati', async () => {
    ownerModeMock.mockReturnValue(
      new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })
    );
    const res = await POST(buildRequest('detect-secret'));
    expect(res.status).toBe(404);
    expect(detectMock).not.toHaveBeenCalled();
  });

  it('401 jika secret salah', async () => {
    const res = await POST(buildRequest('wrong'));
    expect(res.status).toBe(401);
    expect(detectMock).not.toHaveBeenCalled();
  });

  it('503 jika secret belum di-set', async () => {
    vi.stubEnv('QRIS_DETECT_SECRET', '');
    const res = await POST(buildRequest('detect-secret'));
    expect(res.status).toBe(503);
  });

  it('meneruskan payload valid ke detector', async () => {
    detectMock.mockResolvedValue({
      result: 'matched',
      amount: 199247,
      orderId: 'ORD-A',
      message: 'ok',
    });
    const res = await POST(buildRequest('detect-secret'));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; orderId: string };
    expect(json.success).toBe(true);
    expect(json.orderId).toBe('ORD-A');
    expect(detectMock).toHaveBeenCalledTimes(1);
  });
});
