import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const {
  validateAdminMock,
  requireOwnerModeMock,
  bootstrapMock,
  logActivityMock,
  archiveCouponMock,
  createCouponMock,
  listCouponsMock,
  updateCouponMock,
  generateCouponCodeMock,
} = vi.hoisted(() => ({
  validateAdminMock: vi.fn(),
  requireOwnerModeMock: vi.fn(),
  bootstrapMock: vi.fn(),
  logActivityMock: vi.fn(),
  archiveCouponMock: vi.fn(),
  createCouponMock: vi.fn(),
  listCouponsMock: vi.fn(),
  updateCouponMock: vi.fn(),
  generateCouponCodeMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ validateAdminRequest: validateAdminMock }));
vi.mock('@/lib/ownerMode', () => ({ requireOwnerMode: requireOwnerModeMock }));
vi.mock('@/lib/cloudflareD1', () => ({ bootstrapD1Schema: bootstrapMock }));
vi.mock('@/lib/services/auditLogger', () => ({ logActivity: logActivityMock }));
vi.mock('@/lib/services/couponService', () => ({
  archiveCoupon: archiveCouponMock,
  createCoupon: createCouponMock,
  listCoupons: listCouponsMock,
  updateCoupon: updateCouponMock,
}));
vi.mock('@/lib/services/checkoutPricing', () => ({ generateCouponCode: generateCouponCodeMock }));

import { GET, POST } from './route';

describe('/api/admin/coupons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireOwnerModeMock.mockReturnValue(null);
    bootstrapMock.mockResolvedValue(undefined);
    validateAdminMock.mockResolvedValue(true);
    logActivityMock.mockResolvedValue(undefined);
    generateCouponCodeMock.mockReturnValue('HEMAT-ABC123');
  });

  it('memblokir non-owner deployment dengan 404 pada GET dan POST', async () => {
    requireOwnerModeMock.mockReturnValue(NextResponse.json({ error: 'Not Found' }, { status: 404 }));

    const getRes = await GET(new NextRequest('http://localhost/api/admin/coupons'));
    const postRes = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'generate' }),
      })
    );

    expect(getRes.status).toBe(404);
    expect(postRes.status).toBe(404);
    expect(listCouponsMock).not.toHaveBeenCalled();
  });

  it('mengembalikan 401 saat admin belum terautentikasi', async () => {
    validateAdminMock.mockResolvedValue(false);

    const getRes = await GET(new NextRequest('http://localhost/api/admin/coupons'));
    const postRes = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'generate' }),
      })
    );

    expect(getRes.status).toBe(401);
    expect(postRes.status).toBe(401);
  });

  it('GET mengembalikan daftar kupon', async () => {
    listCouponsMock.mockResolvedValueOnce([{ id: 'c1', code: 'HEMAT10' }]);

    const res = await GET(new NextRequest('http://localhost/api/admin/coupons'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, coupons: [{ id: 'c1', code: 'HEMAT10' }] });
  });

  it('POST action generate mengusulkan kode kupon', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'generate', prefix: 'RAMADAN' }),
      })
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(generateCouponCodeMock).toHaveBeenCalledWith('RAMADAN');
    expect(body).toEqual({ success: true, code: 'HEMAT-ABC123' });
  });

  it('POST action create menyimpan kupon dan mencatat log aktivitas', async () => {
    createCouponMock.mockResolvedValueOnce({
      success: true,
      coupon: { id: 'cpn-1', code: 'HEMAT20' },
    });

    const res = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'create', code: 'HEMAT20', discountType: 'percent', value: 20 }),
      })
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.coupon.code).toBe('HEMAT20');
    expect(logActivityMock).toHaveBeenCalledWith(
      'admin.coupon.created',
      expect.objectContaining({ couponId: 'cpn-1', code: 'HEMAT20' })
    );
  });

  it('POST action update & archive memvalidasi id dan mencatat log', async () => {
    const missingIdRes = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'update' }),
      })
    );
    expect(missingIdRes.status).toBe(400);

    updateCouponMock.mockResolvedValueOnce({
      success: true,
      coupon: { id: 'cpn-1', code: 'HEMAT25' },
    });
    const updateRes = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'update', id: 'cpn-1', value: 25 }),
      })
    );
    expect(updateRes.status).toBe(200);
    expect(logActivityMock).toHaveBeenCalledWith(
      'admin.coupon.updated',
      expect.objectContaining({ couponId: 'cpn-1', code: 'HEMAT25' })
    );

    archiveCouponMock.mockResolvedValueOnce({ success: true });
    const archiveRes = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'archive', id: 'cpn-1' }),
      })
    );
    expect(archiveRes.status).toBe(200);
    expect(logActivityMock).toHaveBeenCalledWith(
      'admin.coupon.archived',
      expect.objectContaining({ couponId: 'cpn-1' })
    );
  });

  it('POST menolak action tidak valid dengan 400', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'destroy' }),
      })
    );
    expect(res.status).toBe(400);
  });
});
