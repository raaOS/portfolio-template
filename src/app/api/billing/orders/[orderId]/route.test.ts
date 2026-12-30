import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  bootstrapMock,
  queryD1Mock,
  expireOrderMock,
  uploadProofMock,
  verifyTokenMock,
  validateAdminMock,
  rateLimitMock,
  logActivityMock,
} = vi.hoisted(() => ({
  bootstrapMock: vi.fn(),
  queryD1Mock: vi.fn(),
  expireOrderMock: vi.fn(),
  uploadProofMock: vi.fn(),
  verifyTokenMock: vi.fn(),
  validateAdminMock: vi.fn(),
  rateLimitMock: vi.fn(),
  logActivityMock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({
  bootstrapD1Schema: bootstrapMock,
  queryD1: queryD1Mock,
}));
vi.mock('@/lib/services/orderService', () => ({
  expireOrderIfStale: expireOrderMock,
  uploadPaymentProof: uploadProofMock,
  verifyOrderAccessToken: verifyTokenMock,
}));
vi.mock('@/lib/auth', () => ({ validateAdminRequest: validateAdminMock }));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: rateLimitMock }));
vi.mock('@/lib/services/auditLogger', () => ({ logActivity: logActivityMock }));

import { GET, POST } from './route';

const ORDER_ID = 'ORD-20261216-ABCDEF';
const ctx = { params: Promise.resolve({ orderId: ORDER_ID }) };

describe('/api/billing/orders/[orderId]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bootstrapMock.mockResolvedValue(undefined);
    expireOrderMock.mockResolvedValue(undefined);
    rateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    validateAdminMock.mockResolvedValue(false);
    verifyTokenMock.mockResolvedValue(true);
    logActivityMock.mockResolvedValue(undefined);
  });

  it('GET menyertakan cancel_reason dan terms_accepted_at pada query dan respons (T-048, T-096)', async () => {
    queryD1Mock
      .mockResolvedValueOnce([
        {
          id: ORDER_ID,
          desired_slug: 'budi',
          buyer_name: 'Budi',
          buyer_email: 'budi@example.com',
          buyer_whatsapp: '6281234567890',
          amount: 199001,
          status: 'canceled',
          cancel_reason: 'Nominal transfer tidak cocok.',
          terms_accepted_at: null,
        },
      ])
      .mockResolvedValueOnce([]);

    const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}?token=valid`);
    const res = await GET(req, ctx);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(String(queryD1Mock.mock.calls[0][0])).toContain('cancel_reason');
    expect(String(queryD1Mock.mock.calls[0][0])).toContain('refund_required');
    expect(String(queryD1Mock.mock.calls[0][0])).toContain('terms_accepted_at');
    expect(body.order.cancel_reason).toBe('Nominal transfer tidak cocok.');
    expect(body.order.terms_accepted_at).toBeNull();
  });

  it('POST menjalankan expireOrderIfStale sebelum uploadPaymentProof & meneruskan termsAcceptedAt (T-114, T-096)', async () => {
    const callOrder: string[] = [];
    expireOrderMock.mockImplementation(async () => {
      callOrder.push('expire');
    });
    uploadProofMock.mockImplementation(async () => {
      callOrder.push('upload');
      return { success: true };
    });

    const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}`, {
      method: 'POST',
      body: JSON.stringify({
        proofUrl: 'https://example.com/bukti.jpg',
        token: 'valid',
        termsAccepted: true,
      }),
    });
    const res = await POST(req, ctx);

    expect(res.status).toBe(200);
    expect(expireOrderMock).toHaveBeenCalledWith(ORDER_ID);
    expect(callOrder).toEqual(['expire', 'upload']);
    expect(uploadProofMock).toHaveBeenCalledWith(
      ORDER_ID,
      'https://example.com/bukti.jpg',
      expect.any(Object),
      expect.objectContaining({
        termsAcceptedAt: expect.any(String),
        requireTermsAccepted: true,
      })
    );
  });
});
