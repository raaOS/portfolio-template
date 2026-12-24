import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  validateAdminRequestMock,
  validateSiteMutationRequestMock,
  queryD1Mock,
  isOwnerModeMock,
  enforceRequestRateLimitMock,
  getEntitledTemplateIdsMock,
  hasAccessMock,
  getOwnerWhatsappMock,
  revalidatePathMock,
} = vi.hoisted(() => ({
  validateAdminRequestMock: vi.fn(),
  validateSiteMutationRequestMock: vi.fn(),
  queryD1Mock: vi.fn(),
  isOwnerModeMock: vi.fn(() => false),
  enforceRequestRateLimitMock: vi.fn(),
  getEntitledTemplateIdsMock: vi.fn(),
  hasAccessMock: vi.fn(),
  getOwnerWhatsappMock: vi.fn(),
  revalidatePathMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminRequestMock,
}));

vi.mock('@/lib/admin/siteMutationAuth', () => ({
  validateSiteMutationRequest: validateSiteMutationRequestMock,
}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
}));

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'test-site',
}));

vi.mock('@/lib/ownerMode', () => ({
  isOwnerMode: isOwnerModeMock,
}));

vi.mock('@/lib/security/request', () => ({
  enforceRequestRateLimit: enforceRequestRateLimitMock,
}));

vi.mock('@/lib/services/templateEntitlementsService', () => ({
  templateEntitlementsService: {
    getEntitledTemplateIds: getEntitledTemplateIdsMock,
    hasAccess: hasAccessMock,
  },
}));

vi.mock('@/lib/services/pricingConfigService', () => ({
  getOwnerWhatsapp: getOwnerWhatsappMock,
}));

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

import { GET, PATCH } from './route';

function buildGetRequest() {
  return new NextRequest('http://localhost/api/admin/site-template');
}

function buildPatchRequest(body: unknown, rawBody?: string) {
  return new NextRequest('http://localhost/api/admin/site-template', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: rawBody ?? JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  isOwnerModeMock.mockReturnValue(false);
  enforceRequestRateLimitMock.mockResolvedValue({ allowed: true });
  getEntitledTemplateIdsMock.mockResolvedValue(['os-desktop']);
  hasAccessMock.mockResolvedValue(false);
  getOwnerWhatsappMock.mockResolvedValue('628123456789');
  validateSiteMutationRequestMock.mockResolvedValue({ role: 'admin' });
});

describe('GET /api/admin/site-template', () => {
  it('menolak tanpa sesi admin (401)', async () => {
    validateAdminRequestMock.mockResolvedValue(false);

    const res = await GET(buildGetRequest());
    expect(res.status).toBe(401);
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('mengembalikan active_template_key dan ownedTemplates dari D1', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValue([{ active_template_key: 'infinite-canvas' }]);
    getEntitledTemplateIdsMock.mockResolvedValue(['os-desktop', 'infinite-canvas']);

    const res = await GET(buildGetRequest());
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.activeTemplateKey).toBe('infinite-canvas');
    expect(json.ownedTemplates).toEqual(['os-desktop', 'infinite-canvas']);
    expect(json.upsell).toEqual({
      pricingUrl: 'https://makeitbetter.my.id/harga',
      whatsappNumber: '628123456789',
    });
    expect(queryD1Mock).toHaveBeenCalledWith(
      'SELECT active_template_key FROM sites WHERE id = ? LIMIT 1',
      ['test-site']
    );
  });

  it('meneruskan leafthrough sebagai template aktif yang dikenal', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValue([{ active_template_key: 'leafthrough' }]);
    getEntitledTemplateIdsMock.mockResolvedValue([]);

    const res = await GET(buildGetRequest());
    const json = await res.json();
    expect(json.activeTemplateKey).toBe('leafthrough');
    // Template aktif tetap masuk daftar dimiliki walau entitlement query kosong.
    expect(json.ownedTemplates).toEqual(['leafthrough']);
  });

  it('nilai asing dari D1 dinetralkan ke null (bukan crash)', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValue([{ active_template_key: 'template-racun' }]);

    const res = await GET(buildGetRequest());
    const json = await res.json();
    expect(json.activeTemplateKey).toBeNull();
  });

  it('FAIL-OPEN: D1 gagal → 200 dengan activeTemplateKey null', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    queryD1Mock.mockRejectedValue(new Error('D1 sesaat down'));

    const res = await GET(buildGetRequest());
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.activeTemplateKey).toBeNull();
  });
});

describe('PATCH /api/admin/site-template — uji pembobolan & perpindahan template', () => {
  it('menolak request anonim atau tanpa CSRF valid (401)', async () => {
    validateSiteMutationRequestMock.mockResolvedValue(null);

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    expect(res.status).toBe(401);
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('menolak saat rate limit habis (429)', async () => {
    enforceRequestRateLimitMock.mockResolvedValue({ allowed: false, retryAfter: 45 });

    const res = await PATCH(buildPatchRequest({ templateKey: 'os-desktop' }));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('45');
    expect(validateSiteMutationRequestMock).not.toHaveBeenCalled();
  });

  it('menolak input racun, SQLi, JSON rusak, dan template tidak dikenal (400)', async () => {
    for (const badBody of [
      { templateKey: 'template-racun' },
      { templateKey: "os-desktop'; DROP TABLE sites;--" },
      { templateKey: '__proto__' },
      { templateKey: 123 },
      {},
    ]) {
      const res = await PATCH(buildPatchRequest(badBody));
      expect(res.status).toBe(400);
    }

    const malformed = await PATCH(buildPatchRequest({}, '{bad-json'));
    expect(malformed.status).toBe(400);
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('MEMBLOKIR bypass DevTools ke template yang belum dibeli (403)', async () => {
    hasAccessMock.mockResolvedValue(false);

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    const json = await res.json();
    expect(res.status).toBe(403);
    expect(json.success).toBe(false);
    expect(hasAccessMock).toHaveBeenCalledWith('test-site', 'leafthrough');
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('FAIL-CLOSED: saat cek entitlement error di D1, tolak 503 tanpa UPDATE', async () => {
    hasAccessMock.mockRejectedValue(new Error('D1 unreachable'));

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    expect(res.status).toBe(503);
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('mengembalikan 404 jika baris site tidak ditemukan', async () => {
    hasAccessMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValueOnce([]);

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    expect(res.status).toBe(404);
  });

  it('idempoten (no-op) jika memilih template yang sudah aktif', async () => {
    hasAccessMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValueOnce([
      { id: 'test-site', status: 'active', active_template_key: 'os-desktop' },
    ]);

    const res = await PATCH(buildPatchRequest({ templateKey: 'os-desktop' }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.changed).toBe(false);
    expect(queryD1Mock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('menolak pergantian template jika situs berstatus suspended (403)', async () => {
    hasAccessMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValueOnce([
      { id: 'test-site', status: 'suspended', active_template_key: 'os-desktop' },
    ]);

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    expect(res.status).toBe(403);
    expect(queryD1Mock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('mengaktifkan template yang dimiliki, memverifikasi baca balik, mencatat audit, dan merevalidasi cache', async () => {
    hasAccessMock.mockResolvedValue(true);
    queryD1Mock
      .mockResolvedValueOnce([
        { id: 'test-site', status: 'active', active_template_key: 'os-desktop' },
      ])
      .mockResolvedValueOnce([]) // UPDATE
      .mockResolvedValueOnce([{ active_template_key: 'leafthrough' }]) // Verifikasi baca balik
      .mockResolvedValueOnce([]); // Audit log

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({
      success: true,
      activeTemplateKey: 'leafthrough',
      previousTemplateKey: 'os-desktop',
      changed: true,
    });
    expect(queryD1Mock).toHaveBeenNthCalledWith(
      2,
      'UPDATE sites SET active_template_key = ?, updated_at = ? WHERE id = ?',
      ['leafthrough', expect.any(String), 'test-site']
    );
    expect(queryD1Mock).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining('INSERT INTO audit_logs'),
      [expect.stringMatching(/^audit_/), 'test-site', 'CLIENT_TEMPLATE_SWITCH_leafthrough']
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/');
    expect(revalidatePathMock).toHaveBeenCalledWith('/projects');
    expect(revalidatePathMock).toHaveBeenCalledWith('/workspace');
    expect(revalidatePathMock).toHaveBeenCalledWith('/preview/os-desktop');
    expect(revalidatePathMock).toHaveBeenCalledWith('/preview/infinite-canvas');
    expect(revalidatePathMock).toHaveBeenCalledWith('/preview/spatial-gallery');
    expect(revalidatePathMock).toHaveBeenCalledWith('/preview/leafthrough');
  });

  it('mengembalikan 500 jika verifikasi baca balik tidak cocok', async () => {
    hasAccessMock.mockResolvedValue(true);
    queryD1Mock
      .mockResolvedValueOnce([
        { id: 'test-site', status: 'active', active_template_key: 'os-desktop' },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ active_template_key: 'os-desktop' }]);

    const res = await PATCH(buildPatchRequest({ templateKey: 'leafthrough' }));
    expect(res.status).toBe(500);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
