import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const {
  validateAdminMock,
  requireOwnerModeMock,
  getTemplateMock,
  grantEntitlementMock,
  revokeEntitlementMock,
  getSiteEntitlementsMock,
  queryD1Mock,
} = vi.hoisted(() => ({
  validateAdminMock: vi.fn(),
  requireOwnerModeMock: vi.fn(),
  getTemplateMock: vi.fn(),
  grantEntitlementMock: vi.fn(),
  revokeEntitlementMock: vi.fn(),
  getSiteEntitlementsMock: vi.fn(),
  queryD1Mock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ validateAdminRequest: validateAdminMock }));
vi.mock('@/lib/ownerMode', () => ({ requireOwnerMode: requireOwnerModeMock }));
vi.mock('@/lib/services/templateEntitlementsService', () => ({
  templateEntitlementsService: {
    getTemplate: getTemplateMock,
    grantEntitlement: grantEntitlementMock,
    revokeEntitlement: revokeEntitlementMock,
    getSiteEntitlements: getSiteEntitlementsMock,
  },
}));
vi.mock('@/crud/shared/db/connection', () => ({ queryD1: queryD1Mock }));

import { DELETE, GET, POST } from './route';

const ctx = { params: Promise.resolve({ siteId: 'site-123' }) };

describe('/api/admin/sites/[siteId]/entitlements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireOwnerModeMock.mockReturnValue(null);
    validateAdminMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValue([]);
  });

  it('mengembalikan 404 saat bukan owner mode', async () => {
    requireOwnerModeMock.mockReturnValue(NextResponse.json({ error: 'Not Found' }, { status: 404 }));

    const res = await GET(new NextRequest('http://localhost/api/admin/sites/site-123/entitlements'), ctx);
    expect(res.status).toBe(404);
    expect(getSiteEntitlementsMock).not.toHaveBeenCalled();
  });

  it('mengembalikan 401 saat admin tidak valid', async () => {
    validateAdminMock.mockResolvedValue(false);

    const res = await POST(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements', {
        method: 'POST',
        body: JSON.stringify({ templateId: 'leafthrough' }),
      }),
      ctx
    );
    expect(res.status).toBe(401);
  });

  it('GET mengembalikan daftar entitlement situs', async () => {
    getSiteEntitlementsMock.mockResolvedValueOnce([{ templateId: 'os-desktop' }]);

    const res = await GET(new NextRequest('http://localhost/api/admin/sites/site-123/entitlements'), ctx);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.entitlements).toEqual([{ templateId: 'os-desktop' }]);
    expect(getSiteEntitlementsMock).toHaveBeenCalledWith('site-123');
  });

  it('POST memvalidasi templateId, memberi entitlement, dan mencatat audit log', async () => {
    const missingRes = await POST(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      ctx
    );
    expect(missingRes.status).toBe(400);

    getTemplateMock.mockResolvedValueOnce(null);
    const notFoundRes = await POST(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements', {
        method: 'POST',
        body: JSON.stringify({ templateId: 'unknown' }),
      }),
      ctx
    );
    expect(notFoundRes.status).toBe(404);

    getTemplateMock.mockResolvedValueOnce({ id: 'leafthrough', price: 199000 });
    grantEntitlementMock.mockResolvedValueOnce({ id: 'ent-1', templateId: 'leafthrough' });

    const okRes = await POST(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements', {
        method: 'POST',
        body: JSON.stringify({ templateId: 'leafthrough' }),
      }),
      ctx
    );
    const body = await okRes.json();

    expect(okRes.status).toBe(200);
    expect(body.success).toBe(true);
    expect(grantEntitlementMock).toHaveBeenCalledWith('site-123', 'leafthrough', {
      price: 199000,
      grantedBy: 'master_admin',
    });
    expect(queryD1Mock).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO audit_logs'),
      expect.arrayContaining(['site-123', 'ENTITLEMENT_GRANTED_leafthrough'])
    );
  });

  it('DELETE mencabut entitlement dan mencatat audit log', async () => {
    const missingRes = await DELETE(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements', { method: 'DELETE' }),
      ctx
    );
    expect(missingRes.status).toBe(400);

    revokeEntitlementMock.mockResolvedValueOnce(false);
    const notFoundRes = await DELETE(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements?templateId=leafthrough', {
        method: 'DELETE',
      }),
      ctx
    );
    expect(notFoundRes.status).toBe(404);

    revokeEntitlementMock.mockResolvedValueOnce(true);
    const okRes = await DELETE(
      new NextRequest('http://localhost/api/admin/sites/site-123/entitlements?templateId=leafthrough', {
        method: 'DELETE',
      }),
      ctx
    );
    const body = await okRes.json();

    expect(okRes.status).toBe(200);
    expect(body.success).toBe(true);
    expect(queryD1Mock).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO audit_logs'),
      expect.arrayContaining(['site-123', 'ENTITLEMENT_REVOKED_leafthrough'])
    );
  });
});
