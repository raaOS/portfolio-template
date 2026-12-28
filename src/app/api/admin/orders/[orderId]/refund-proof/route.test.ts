import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  validateAdminMock,
  bootstrapMock,
  queryD1Mock,
  saveRefundProofMock,
  rateLimitMock,
  isR2ConfiguredMock,
  listR2Mock,
  uploadR2Mock,
  deleteR2Mock,
  getR2ObjectMock,
} = vi.hoisted(() => ({
  validateAdminMock: vi.fn(),
  bootstrapMock: vi.fn(),
  queryD1Mock: vi.fn(),
  saveRefundProofMock: vi.fn(),
  rateLimitMock: vi.fn(),
  isR2ConfiguredMock: vi.fn(),
  listR2Mock: vi.fn(),
  uploadR2Mock: vi.fn(),
  deleteR2Mock: vi.fn(),
  getR2ObjectMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ validateAdminRequest: validateAdminMock }));
vi.mock('@/lib/cloudflareD1', () => ({
  bootstrapD1Schema: bootstrapMock,
  queryD1: queryD1Mock,
}));
vi.mock('@/lib/services/orderService', () => ({ saveRefundProof: saveRefundProofMock }));
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: rateLimitMock }));
vi.mock('@/lib/r2Storage', () => ({
  isR2StorageConfigured: isR2ConfiguredMock,
  listR2ObjectKeys: listR2Mock,
  uploadToR2: uploadR2Mock,
  deleteFromR2: deleteR2Mock,
  getR2Object: getR2ObjectMock,
}));

import { GET, POST } from './route';

const ORDER_ID = 'ORD-20261227-REFUND';
const ctx = { params: Promise.resolve({ orderId: ORDER_ID }) };

function makeUploadRequest() {
  const form = new FormData();
  form.append('file', new File([new Uint8Array([1, 2, 3])], 'bukti-asli.png', { type: 'image/png' }));
  const req = new NextRequest(`http://localhost/api/admin/orders/${ORDER_ID}/refund-proof`, {
    method: 'POST',
  });
  vi.spyOn(req, 'formData').mockResolvedValue(form);
  return req;
}

describe('/api/admin/orders/[orderId]/refund-proof', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OWNER_MODE', 'true');
    validateAdminMock.mockResolvedValue(true);
    bootstrapMock.mockResolvedValue(undefined);
    rateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    isR2ConfiguredMock.mockReturnValue(true);
    listR2Mock.mockResolvedValue([]);
    deleteR2Mock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('menolak unggahan tanpa sesi admin', async () => {
    validateAdminMock.mockResolvedValue(false);
    const res = await POST(makeUploadRequest(), ctx);
    expect(res.status).toBe(401);
    expect(uploadR2Mock).not.toHaveBeenCalled();
  });

  it('menyimpan file refund dengan nama refund_OrderID', async () => {
    uploadR2Mock.mockResolvedValue({
      key: `orders/${ORDER_ID}/refund_${ORDER_ID}.png`,
      url: `/r2/orders/${ORDER_ID}/refund_${ORDER_ID}.png`,
    });
    saveRefundProofMock.mockResolvedValue({
      success: true,
      message: `Bukti refund ${ORDER_ID} tersimpan.`,
    });

    const res = await POST(makeUploadRequest(), ctx);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(uploadR2Mock).toHaveBeenCalledWith(
      expect.objectContaining({
        key: `orders/${ORDER_ID}/refund_${ORDER_ID}.png`,
      })
    );
    expect(saveRefundProofMock).toHaveBeenCalledWith(
      ORDER_ID,
      `/r2/orders/${ORDER_ID}/refund_${ORDER_ID}.png`
    );
  });

  it('GET menolak jika bukti refund belum ada', async () => {
    queryD1Mock.mockResolvedValueOnce([{ refund_proof_url: null }]);
    const res = await GET(
      new NextRequest(`http://localhost/api/admin/orders/${ORDER_ID}/refund-proof`),
      ctx
    );
    expect(res.status).toBe(404);
  });
});
