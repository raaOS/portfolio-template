import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  bootstrapMock,
  expireOrderMock,
  validateOrderMock,
  uploadProofMock,
  verifyTokenMock,
  validateAdminMock,
  rateLimitMock,
  uploadR2Mock,
  isR2ConfiguredMock,
  deleteR2Mock,
  listR2Mock,
} = vi.hoisted(() => ({
  bootstrapMock: vi.fn(),
  expireOrderMock: vi.fn(),
  validateOrderMock: vi.fn(),
  uploadProofMock: vi.fn(),
  verifyTokenMock: vi.fn(),
  validateAdminMock: vi.fn(),
  rateLimitMock: vi.fn(),
  uploadR2Mock: vi.fn(),
  isR2ConfiguredMock: vi.fn(),
  deleteR2Mock: vi.fn(),
  listR2Mock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({ bootstrapD1Schema: bootstrapMock }));
vi.mock('@/lib/services/orderService', () => ({
  expireOrderIfStale: expireOrderMock,
  validateOrderForProofUpload: validateOrderMock,
  uploadPaymentProof: uploadProofMock,
  verifyOrderAccessToken: verifyTokenMock,
}));
vi.mock('@/lib/auth', () => ({ validateAdminRequest: validateAdminMock }));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: rateLimitMock }));
vi.mock('@/lib/r2Storage', () => ({
  uploadToR2: uploadR2Mock,
  isR2StorageConfigured: isR2ConfiguredMock,
  deleteFromR2: deleteR2Mock,
  listR2ObjectKeys: listR2Mock,
}));

import { POST } from './route';

const ORDER_ID = 'ORD-20261216-UPLOAD';
const ctx = { params: Promise.resolve({ orderId: ORDER_ID }) };

function makeFormRequest(
  fileName = 'bukti.png',
  type = 'image/png',
  token = 'valid',
  termsAccepted?: string
) {
  const form = new FormData();
  form.append('token', token);
  form.append('file', new File([new Uint8Array([1, 2, 3])], fileName, { type }));
  if (termsAccepted !== undefined) {
    form.append('termsAccepted', termsAccepted);
  }
  const req = new NextRequest(`http://localhost/api/billing/orders/${ORDER_ID}/proof-upload`, {
    method: 'POST',
  });
  vi.spyOn(req, 'formData').mockResolvedValue(form);
  return req;
}

describe('POST /api/billing/orders/[orderId]/proof-upload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bootstrapMock.mockResolvedValue(undefined);
    expireOrderMock.mockResolvedValue(undefined);
    rateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    validateAdminMock.mockResolvedValue(false);
    verifyTokenMock.mockResolvedValue(true);
    isR2ConfiguredMock.mockReturnValue(true);
    deleteR2Mock.mockResolvedValue(undefined);
    listR2Mock.mockResolvedValue([]);
  });

  it('menolak order yang sudah canceled/activated SEBELUM upload ke R2 (T-114)', async () => {
    validateOrderMock.mockResolvedValue({
      allowed: false,
      statusCode: 400,
      error: 'Pesanan dengan status "canceled" tidak dapat mengunggah bukti bayar',
    });

    const res = await POST(makeFormRequest(), ctx);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toContain('canceled');
    expect(expireOrderMock).toHaveBeenCalledWith(ORDER_ID);
    expect(uploadR2Mock).not.toHaveBeenCalled();
    expect(uploadProofMock).not.toHaveBeenCalled();
  });

  it('menjalankan expireOrderIfStale dan validasi status sebelum uploadToR2 (T-114)', async () => {
    const steps: string[] = [];
    expireOrderMock.mockImplementation(async () => {
      steps.push('expire');
    });
    validateOrderMock.mockImplementation(async () => {
      steps.push('validateStatus');
      return { allowed: true };
    });
    uploadR2Mock.mockImplementation(async () => {
      steps.push('uploadR2');
      return { key: `orders/${ORDER_ID}/proof.png`, url: `/r2/orders/${ORDER_ID}/proof.png` };
    });
    uploadProofMock.mockImplementation(async () => {
      steps.push('uploadProof');
      return { success: true };
    });

    const res = await POST(makeFormRequest('bukti.png', 'image/png', 'valid', 'true'), ctx);
    expect(res.status).toBe(200);
    expect(steps).toEqual(['expire', 'validateStatus', 'uploadR2', 'uploadProof']);
    expect(validateOrderMock).toHaveBeenCalledWith(ORDER_ID, {
      requireTermsAccepted: true,
      hasTermsAccepted: true,
    });
    expect(uploadR2Mock).toHaveBeenCalledWith(
      expect.objectContaining({
        key: `orders/${ORDER_ID}/pembayaran_${ORDER_ID}.png`,
      })
    );
    expect(uploadProofMock).toHaveBeenCalledWith(
      ORDER_ID,
      `/r2/orders/${ORDER_ID}/proof.png`,
      expect.any(Object),
      expect.objectContaining({
        termsAcceptedAt: expect.any(String),
        requireTermsAccepted: true,
      })
    );
  });
});
