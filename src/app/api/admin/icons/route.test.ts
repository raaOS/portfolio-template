import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  validateAdminRequestMock,
  isR2StorageConfiguredMock,
  listR2ObjectKeysMock,
  buildR2PublicUrlMock,
  deleteFromR2Mock,
  siteConfigState,
} = vi.hoisted(() => ({
  validateAdminRequestMock: vi.fn(),
  isR2StorageConfiguredMock: vi.fn(),
  listR2ObjectKeysMock: vi.fn(),
  buildR2PublicUrlMock: vi.fn((key: string) => `/r2/${key}`),
  deleteFromR2Mock: vi.fn(),
  siteConfigState: { siteId: 'site-abc' },
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminRequestMock,
}));

vi.mock('@/crud/shared/config', () => ({
  get SITE_ID() {
    return siteConfigState.siteId;
  },
}));

vi.mock('@/lib/r2Storage', () => ({
  isR2StorageConfigured: isR2StorageConfiguredMock,
  listR2ObjectKeys: listR2ObjectKeysMock,
  buildR2PublicUrl: buildR2PublicUrlMock,
  deleteFromR2: deleteFromR2Mock,
}));

import { GET, DELETE } from './route';

describe('/api/admin/icons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    siteConfigState.siteId = 'site-abc';
    validateAdminRequestMock.mockResolvedValue(true);
    isR2StorageConfiguredMock.mockReturnValue(true);
    listR2ObjectKeysMock.mockResolvedValue([]);
    buildR2PublicUrlMock.mockImplementation((key: string) => `/r2/${key}`);
    deleteFromR2Mock.mockResolvedValue(undefined);
  });

  it('scopes R2 listing prefix to sites/${SITE_ID}/icons-library for tenant sites', async () => {
    listR2ObjectKeysMock.mockResolvedValue(['sites/site-abc/icons-library/custom.webp']);

    const req = new NextRequest('http://localhost/api/admin/icons');
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(listR2ObjectKeysMock).toHaveBeenCalledWith({
      prefix: 'sites/site-abc/icons-library',
    });
    expect(body.icons[0]).toBe('/r2/sites/site-abc/icons-library/custom.webp');
    expect(body.icons.some((icon: string) => icon.startsWith('/assets/icons-library/'))).toBe(true);
  });

  it('uses assets/icons-library prefix when SITE_ID is default-site', async () => {
    siteConfigState.siteId = 'default-site';
    const req = new NextRequest('http://localhost/api/admin/icons');
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(listR2ObjectKeysMock).toHaveBeenCalledWith({
      prefix: 'assets/icons-library',
    });
  });

  it('rejects DELETE outside scoped site icon folder', async () => {
    siteConfigState.siteId = 'site-abc';
    const req = new NextRequest(
      'http://localhost/api/admin/icons?url=%2Fr2%2Fassets%2Ficons-library%2Fother.webp',
      { method: 'DELETE' }
    );
    const res = await DELETE(req);

    expect(res.status).toBe(400);
    expect(deleteFromR2Mock).not.toHaveBeenCalled();
  });

  it('allows DELETE inside scoped site icon folder', async () => {
    siteConfigState.siteId = 'site-abc';
    const req = new NextRequest(
      'http://localhost/api/admin/icons?url=%2Fr2%2Fsites%2Fsite-abc%2Ficons-library%2Ficon.webp',
      { method: 'DELETE' }
    );
    const res = await DELETE(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(deleteFromR2Mock).toHaveBeenCalledWith('sites/site-abc/icons-library/icon.webp');
  });
});
