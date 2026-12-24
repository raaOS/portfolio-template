import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  validateAdminMock,
  isConfiguredMock,
  missingKeysMock,
  uploadToR2Mock,
  deleteFromR2Mock,
  buildR2PublicUrlMock,
  resolveSiteIdMock,
  assertKnownSiteMock,
  getAdminSiteContextMock,
  enforceQuotaMock,
  withSiteQuotaLockMock,
  requireTemplateEditorAccessMock,
  SiteContextErrorMock,
  ProjectQuotaErrorMock,
} = vi.hoisted(() => {
  class SiteContextError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.name = 'SiteContextError';
      this.status = status;
    }
  }
  class ProjectQuotaError extends Error {
    errorCode: string;
    details?: Record<string, unknown>;
    constructor(message: string, errorCode: string, details?: Record<string, unknown>) {
      super(message);
      this.name = 'ProjectQuotaError';
      this.errorCode = errorCode;
      this.details = details;
    }
  }
  return {
    validateAdminMock: vi.fn(),
    isConfiguredMock: vi.fn(),
    missingKeysMock: vi.fn(),
    uploadToR2Mock: vi.fn(),
    deleteFromR2Mock: vi.fn(),
    buildR2PublicUrlMock: vi.fn(),
    resolveSiteIdMock: vi.fn(),
    assertKnownSiteMock: vi.fn(),
    getAdminSiteContextMock: vi.fn(),
    enforceQuotaMock: vi.fn(),
    withSiteQuotaLockMock: vi.fn(),
    requireTemplateEditorAccessMock: vi.fn(),
    SiteContextErrorMock: SiteContextError,
    ProjectQuotaErrorMock: ProjectQuotaError,
  };
});

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminMock,
}));

vi.mock('@/lib/admin/siteMutationAuth', () => ({
  validateSiteMutationRequest: validateAdminMock,
}));

vi.mock('@/lib/r2Storage', () => ({
  buildR2PublicUrl: buildR2PublicUrlMock,
  deleteFromR2: deleteFromR2Mock,
  getMissingR2EnvKeys: missingKeysMock,
  isR2StorageConfigured: isConfiguredMock,
  uploadToR2: uploadToR2Mock,
}));

vi.mock('@/lib/admin/siteRequestContext', () => ({
  resolveRequestSiteId: resolveSiteIdMock,
  assertKnownSite: assertKnownSiteMock,
  SiteContextError: SiteContextErrorMock,
}));

vi.mock('@/lib/admin/projectSiteContext', () => ({
  getAdminSiteContext: getAdminSiteContextMock,
  ProjectQuotaError: ProjectQuotaErrorMock,
}));

vi.mock('@/lib/product/siteStorageUsage', () => ({
  enforceSiteStorageQuotaUnlocked: enforceQuotaMock,
  withSiteQuotaLock: withSiteQuotaLockMock,
}));

vi.mock('@/lib/templates/previewAccess', () => ({
  requireTemplateEditorAccess: requireTemplateEditorAccessMock,
}));

import { POST, DELETE } from './route';

function buildRequestWithFormData(
  fileData: { name: string; type: string; data: BufferSource } | null,
  searchParams: URLSearchParams = new URLSearchParams(),
  method: string = 'POST'
): NextRequest {
  const url = `http://localhost/api/upload?${searchParams.toString()}`;
  const file = fileData ? new File([fileData.data], fileData.name, { type: fileData.type }) : null;
  const fd = new FormData();
  if (file) fd.set('file', file);
  const req = new NextRequest(url, { method, body: fd as unknown as BodyInit });
  vi.spyOn(req, 'formData').mockResolvedValue(fd);
  return req;
}

describe('/api/upload', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    isConfiguredMock.mockReturnValue(true);
    // Default: tenant site aktif dengan kuota — dipakai semua test yang
    // lolos validasi sampai ke tahap upload.
    resolveSiteIdMock.mockResolvedValue('site-1');
    assertKnownSiteMock.mockResolvedValue(undefined);
    getAdminSiteContextMock.mockResolvedValue({
      siteId: 'site-1',
      slug: 'site-1',
      status: 'active',
      quota: { storageMb: 5000, projectLimit: 5, mediaPerProject: 10 },
    });
    enforceQuotaMock.mockResolvedValue({});
    requireTemplateEditorAccessMock.mockResolvedValue(null);
    withSiteQuotaLockMock.mockImplementation((_siteId: string, fn: () => Promise<unknown>) =>
      fn()
    );
  });

  describe('POST', () => {
    it('blocks unauthenticated requests', async () => {
      validateAdminMock.mockResolvedValue(false);

      const req = buildRequestWithFormData({
        name: 'test.png',
        type: 'image/png',
        data: new Uint8Array(10),
      });
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body.error).toBe('Unauthorized');
    });

    it('returns 400 when no file is uploaded', async () => {
      validateAdminMock.mockResolvedValue(true);

      const req = buildRequestWithFormData(null);
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error).toBe('No file uploaded');
    });

    it('returns 400 for invalid file type', async () => {
      validateAdminMock.mockResolvedValue(true);

      const req = buildRequestWithFormData({
        name: 'bad.exe',
        type: 'application/x-msdownload',
        data: new Uint8Array(10),
      });
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error).toBe('Invalid file type');
    });

    it('returns 400 for invalid custom filename characters', async () => {
      validateAdminMock.mockResolvedValue(true);

      const sp = new URLSearchParams({ filename: 'bad!@#file' });
      const req = buildRequestWithFormData(
        { name: 'test.png', type: 'image/png', data: new Uint8Array(10) },
        sp
      );
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error).toContain('Invalid filename');
    });

    it('returns 503 when R2 is not configured (deferred R2) tanpa membaca body formData (anti-OOM)', async () => {
      validateAdminMock.mockResolvedValue(true);
      isConfiguredMock.mockReturnValue(false);

      const req = buildRequestWithFormData({
        name: 'test.png',
        type: 'image/png',
        data: new Uint8Array(10),
      });
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(503);
      expect(body.error).toContain('Media belum diaktifkan');
      expect(req.formData).not.toHaveBeenCalled();
    });

    it('rejects oversized images', async () => {
      validateAdminMock.mockResolvedValue(true);

      const req = buildRequestWithFormData({
        name: 'large.jpg',
        type: 'image/jpeg',
        data: new Uint8Array(31 * 1024 * 1024),
      });
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(413);
      expect(body.error).toContain('melewati batas');
    });

    it('rejects oversized videos', async () => {
      validateAdminMock.mockResolvedValue(true);

      const req = buildRequestWithFormData({
        name: 'large.mp4',
        type: 'video/mp4',
        data: new Uint8Array(61 * 1024 * 1024),
      });
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(413);
      expect(body.error).toContain('melewati batas');
    });

    it('rejects oversized audio', async () => {
      validateAdminMock.mockResolvedValue(true);

      const req = buildRequestWithFormData({
        name: 'large.mp3',
        type: 'audio/mpeg',
        data: new Uint8Array(26 * 1024 * 1024),
      });
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(413);
      expect(body.error).toContain('melewati batas');
    });

    it('rejects GIF wallpaper uploads', async () => {
      validateAdminMock.mockResolvedValue(true);

      const sp = new URLSearchParams({ folder: 'wallpapers' });
      const req = buildRequestWithFormData(
        { name: 'anim.gif', type: 'image/gif', data: new Uint8Array(100) },
        sp
      );
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(415);
      expect(body.error).toContain('tidak didukung');
    });

    it('rejects SVG wallpaper uploads', async () => {
      validateAdminMock.mockResolvedValue(true);

      const sp = new URLSearchParams({ folder: 'wallpapers' });
      const req = buildRequestWithFormData(
        { name: 'icon.svg', type: 'image/svg+xml', data: new Uint8Array(50) },
        sp
      );
      const response = await POST(req as never);
      await response.json();

      expect(response.status).toBe(415);
    });

    it('handles direct upload with skipImageOptimization flag', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({ url: 'https://example.com/r2/projects/myfile.png' });
      buildR2PublicUrlMock.mockReturnValue('https://example.com/r2/projects/myfile.png');

      const sp = new URLSearchParams({ filename: 'myfile', skipImageOptimization: '1' });
      const req = buildRequestWithFormData(
        { name: 'photo.png', type: 'image/png', data: new Uint8Array(100) },
        sp
      );
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.url).toBeDefined();
      expect(body.finalFilename).toBe('myfile.png');
    });

    it('enforces storage quota for tenant-scoped paths', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({ url: 'https://example.com/r2/projects/myfile.png' });
      buildR2PublicUrlMock.mockReturnValue('https://example.com/r2/projects/myfile.png');

      const sp = new URLSearchParams({ filename: 'myfile', skipImageOptimization: '1' });
      const req = buildRequestWithFormData(
        { name: 'photo.png', type: 'image/png', data: new Uint8Array(100) },
        sp
      );
      const response = await POST(req as never);
      await response.json();

      expect(response.status).toBe(200);
      expect(withSiteQuotaLockMock).toHaveBeenCalledWith('site-1', expect.any(Function));
      expect(enforceQuotaMock).toHaveBeenCalledWith(
        'site-1',
        100,
        expect.objectContaining({ storageMb: 5000 })
      );
      expect(uploadToR2Mock).toHaveBeenCalledTimes(1);
    });

    it('returns 403 when storage quota is exceeded', async () => {
      validateAdminMock.mockResolvedValue(true);
      enforceQuotaMock.mockRejectedValue(
        new ProjectQuotaErrorMock('Storage quota exceeded. Limit: 5000 MB', 'STORAGE_LIMIT_EXCEEDED', {
          siteId: 'site-1',
        })
      );

      const sp = new URLSearchParams({ filename: 'myfile', skipImageOptimization: '1' });
      const req = buildRequestWithFormData(
        { name: 'photo.png', type: 'image/png', data: new Uint8Array(100) },
        sp
      );
      const response = await POST(req as never);
      const body = await response.json();

      expect(response.status).toBe(403);
      expect(body.errorCode).toBe('STORAGE_LIMIT_EXCEEDED');
      expect(uploadToR2Mock).not.toHaveBeenCalled();
    });

    it('mengizinkan upload model 3D .glb untuk folder Spatial models dan menolak .glb di folder lain', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({
        url: '/r2/sites/site-1/templates/spatial-gallery/models/statue.glb',
      });

      const okRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'models' })
        ) as never
      );
      const okBody = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okBody.storagePath).toMatch(/^sites\/site-1\/templates\/spatial-gallery\/models\//);

      const otherRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'assets/media' })
        ) as never
      );
      expect(otherRes.status).toBe(400);
    });

    it('menutup bypass GIF/SVG wallpaper lewat alias dan sub-folder tanpa entitlement', async () => {
      validateAdminMock.mockResolvedValue(true);

      for (const aliasFolder of ['assets/wallpapers', 'templates/os-desktop/wallpapers']) {
        const res = await POST(
          buildRequestWithFormData(
            { name: 'bad.svg', type: 'image/svg+xml', data: new Uint8Array(32) },
            new URLSearchParams({ folder: aliasFolder })
          ) as never
        );
        expect(res.status).toBe(415);
      }

      requireTemplateEditorAccessMock.mockResolvedValueOnce(
        Response.json({ error: 'Template tidak termasuk dalam akses situs ini.' }, { status: 403 })
      );
      const subReq = buildRequestWithFormData(
        { name: 'wall.png', type: 'image/png', data: new Uint8Array(32) },
        new URLSearchParams({ folder: 'assets/wallpapers/custom' })
      );
      const subRes = await POST(subReq as never);
      expect(subRes.status).toBe(403);
      expect(subReq.formData).not.toHaveBeenCalled();
    });

    it('rejects cross-site upload when validateSiteMutationRequest returns null', async () => {
      validateAdminMock.mockImplementation(async (_req: unknown, siteId?: string) =>
        siteId === 'other-site' ? null : { role: 'admin' }
      );
      resolveSiteIdMock.mockResolvedValue('other-site');

      const req = buildRequestWithFormData({
        name: 'test.png',
        type: 'image/png',
        data: new Uint8Array(10),
      });
      const response = await POST(req as never);
      expect(response.status).toBe(401);
      expect(uploadToR2Mock).not.toHaveBeenCalled();
    });

    it('mengizinkan upload model 3D .glb untuk folder Spatial models dan menolak .glb di folder lain', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({
        url: '/r2/sites/site-1/templates/spatial-gallery/models/statue.glb',
      });

      const okRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'models' })
        ) as never
      );
      const okBody = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okBody.storagePath).toMatch(/^sites\/site-1\/templates\/spatial-gallery\/models\//);

      const otherRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'assets/media' })
        ) as never
      );
      expect(otherRes.status).toBe(400);
    });

    it('menutup bypass GIF/SVG wallpaper lewat alias dan sub-folder tanpa entitlement', async () => {
      validateAdminMock.mockResolvedValue(true);

      for (const aliasFolder of ['assets/wallpapers', 'templates/os-desktop/wallpapers']) {
        const res = await POST(
          buildRequestWithFormData(
            { name: 'bad.svg', type: 'image/svg+xml', data: new Uint8Array(32) },
            new URLSearchParams({ folder: aliasFolder })
          ) as never
        );
        expect(res.status).toBe(415);
      }

      requireTemplateEditorAccessMock.mockResolvedValueOnce(
        Response.json({ error: 'Template tidak termasuk dalam akses situs ini.' }, { status: 403 })
      );
      const subReq = buildRequestWithFormData(
        { name: 'wall.png', type: 'image/png', data: new Uint8Array(32) },
        new URLSearchParams({ folder: 'assets/wallpapers/custom' })
      );
      const subRes = await POST(subReq as never);
      expect(subRes.status).toBe(403);
      expect(subReq.formData).not.toHaveBeenCalled();
    });

    it('skips quota enforcement for default-site legacy layout', async () => {
      validateAdminMock.mockResolvedValue(true);
      resolveSiteIdMock.mockResolvedValue('default-site');
      uploadToR2Mock.mockResolvedValue({ url: 'https://example.com/r2/projects/myfile.png' });
      buildR2PublicUrlMock.mockReturnValue('https://example.com/r2/projects/myfile.png');

      const sp = new URLSearchParams({ filename: 'myfile', skipImageOptimization: '1' });
      const req = buildRequestWithFormData(
        { name: 'photo.png', type: 'image/png', data: new Uint8Array(100) },
        sp
      );
      const response = await POST(req as never);
      await response.json();

      expect(response.status).toBe(200);
      expect(enforceQuotaMock).not.toHaveBeenCalled();
      expect(withSiteQuotaLockMock).not.toHaveBeenCalled();
    });

    it('mengizinkan upload PDF valid (%PDF-) dengan ekstensi .pdf dan menolak file palsu berekstensi .pdf', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({
        url: '/r2/sites/site-1/explorer/root/123-deck.pdf',
      });

      const validPdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
      const okRes = await POST(
        buildRequestWithFormData(
          { name: 'Brand-Deck.pdf', type: 'application/pdf', data: validPdfBytes },
          new URLSearchParams({ folder: 'assets/explorer/root' })
        ) as never
      );
      const okBody = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okBody.contentType).toBe('application/pdf');
      expect(okBody.finalFilename).toMatch(/\.pdf$/);

      const fakePdfBytes = new TextEncoder().encode('<html><script>alert(1)</script></html>');
      const badRes = await POST(
        buildRequestWithFormData(
          { name: 'evil.pdf', type: 'application/pdf', data: fakePdfBytes },
          new URLSearchParams({ folder: 'assets/explorer/root' })
        ) as never
      );
      expect(badRes.status).toBe(400);

      // PDF sah dengan UTF-8 BOM (ISO 32000-1 memperbolehkan %PDF- di 1024 byte pertama)
      const bomPdfBytes = new Uint8Array([0xef, 0xbb, 0xbf, ...validPdfBytes]);
      const bomRes = await POST(
        buildRequestWithFormData(
          { name: 'Bom-Deck.pdf', type: 'application/pdf', data: bomPdfBytes },
          new URLSearchParams({ folder: 'assets/explorer/root' })
        ) as never
      );
      expect(bomRes.status).toBe(200);
    });
  });

  describe('DELETE', () => {
    it('blocks unauthenticated requests', async () => {
      validateAdminMock.mockResolvedValue(false);

      const request = new NextRequest('http://localhost/api/upload?path=assets/test.png');
      const response = await DELETE(request as never);
      await response.json();

      expect(response.status).toBe(401);
    });

    it('returns 400 when path is missing', async () => {
      validateAdminMock.mockResolvedValue(true);

      const request = new NextRequest('http://localhost/api/upload');
      const response = await DELETE(request as never);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error).toBe('Missing storage path');
    });

    it('returns 403 for forbidden path prefix', async () => {
      validateAdminMock.mockResolvedValue(true);

      const request = new NextRequest('http://localhost/api/upload?path=malicious/file.txt');
      const response = await DELETE(request as never);
      const body = await response.json();

      expect(response.status).toBe(403);
      expect(body.error).toBe('Forbidden path');
    });

    it('deletes a file from allowed path successfully', async () => {
      validateAdminMock.mockResolvedValue(true);
      deleteFromR2Mock.mockResolvedValue(undefined);

      const request = new NextRequest('http://localhost/api/upload?path=assets/media/old-file.png');
      const response = await DELETE(request as never);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.success).toBe(true);
      expect(deleteFromR2Mock).toHaveBeenCalledWith('assets/media/old-file.png');
    });

    it.each([
      'sites/other-site/media/pic.png',
      'sites/default-site/backups/db.json',
      'assets/../secrets.json',
      'assets\\media\\pic.png',
    ])('rejects traversal, backup, and cross-site delete path %s', async (badPath) => {
      validateAdminMock.mockResolvedValue(true);

      const request = new NextRequest(
        `http://localhost/api/upload?path=${encodeURIComponent(badPath)}`
      );
      const response = await DELETE(request as never);

      expect(response.status).toBe(403);
      expect(deleteFromR2Mock).not.toHaveBeenCalled();
    });

    it('rejects folder traversal in POST', async () => {
      validateAdminMock.mockResolvedValue(true);

      const sp = new URLSearchParams({ folder: '../etc' });
      const req = buildRequestWithFormData(
        { name: 'photo.png', type: 'image/png', data: new Uint8Array(100) },
        sp
      );
      const response = await POST(req as never);

      expect(response.status).toBe(403);
      expect(uploadToR2Mock).not.toHaveBeenCalled();
    });

    it('mengizinkan upload model 3D .glb untuk folder Spatial models dan menolak .glb di folder lain', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({
        url: '/r2/sites/site-1/templates/spatial-gallery/models/statue.glb',
      });

      const okRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'models' })
        ) as never
      );
      const okBody = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okBody.storagePath).toMatch(/^sites\/site-1\/templates\/spatial-gallery\/models\//);

      const otherRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'assets/media' })
        ) as never
      );
      expect(otherRes.status).toBe(400);
    });

    it('menutup bypass GIF/SVG wallpaper lewat alias dan sub-folder tanpa entitlement', async () => {
      validateAdminMock.mockResolvedValue(true);

      for (const aliasFolder of ['assets/wallpapers', 'templates/os-desktop/wallpapers']) {
        const res = await POST(
          buildRequestWithFormData(
            { name: 'bad.svg', type: 'image/svg+xml', data: new Uint8Array(32) },
            new URLSearchParams({ folder: aliasFolder })
          ) as never
        );
        expect(res.status).toBe(415);
      }

      requireTemplateEditorAccessMock.mockResolvedValueOnce(
        Response.json({ error: 'Template tidak termasuk dalam akses situs ini.' }, { status: 403 })
      );
      const subReq = buildRequestWithFormData(
        { name: 'wall.png', type: 'image/png', data: new Uint8Array(32) },
        new URLSearchParams({ folder: 'assets/wallpapers/custom' })
      );
      const subRes = await POST(subReq as never);
      expect(subRes.status).toBe(403);
      expect(subReq.formData).not.toHaveBeenCalled();
    });

    it('memetakan aset template ke folder R2 rapi dan menolak upload ke template tanpa entitlement (403)', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({
        url: '/r2/sites/site-1/templates/leafthrough/media/page.png',
      });

      const spAllowed = new URLSearchParams({ folder: 'assets/templates/leafthrough/media' });
      const okReq = buildRequestWithFormData(
        { name: 'page.png', type: 'image/png', data: new Uint8Array(100) },
        spAllowed
      );
      const okRes = await POST(okReq as never);
      const okBody = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okBody.storagePath).toMatch(/^sites\/site-1\/templates\/leafthrough\/media\//);

      requireTemplateEditorAccessMock.mockResolvedValueOnce(
        Response.json({ error: 'Template tidak termasuk dalam akses situs ini.' }, { status: 403 })
      );
      const deniedReq = buildRequestWithFormData(
        { name: 'page.png', type: 'image/png', data: new Uint8Array(100) },
        spAllowed
      );
      const deniedRes = await POST(deniedReq as never);
      expect(deniedRes.status).toBe(403);
    });

    it('menolak folder template palsu (400) dan double-slash / backups (403)', async () => {
      validateAdminMock.mockResolvedValue(true);

      const badTemplate = await POST(
        buildRequestWithFormData(
          { name: 'a.png', type: 'image/png', data: new Uint8Array(10) },
          new URLSearchParams({ folder: 'assets/templates/palsu/media' })
        ) as never
      );
      expect(badTemplate.status).toBe(400);

      for (const badFolder of ['assets/backups/db', 'assets//wallpapers', 'assets/%2e%2e/x']) {
        const res = await POST(
          buildRequestWithFormData(
            { name: 'a.png', type: 'image/png', data: new Uint8Array(10) },
            new URLSearchParams({ folder: badFolder })
          ) as never
        );
        expect(res.status).toBe(403);
      }
      expect(uploadToR2Mock).not.toHaveBeenCalled();
    });

    it('mengizinkan upload model 3D .glb untuk folder Spatial models dan menolak .glb di folder lain', async () => {
      validateAdminMock.mockResolvedValue(true);
      uploadToR2Mock.mockResolvedValue({
        url: '/r2/sites/site-1/templates/spatial-gallery/models/statue.glb',
      });

      const okRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'models' })
        ) as never
      );
      const okBody = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okBody.storagePath).toMatch(/^sites\/site-1\/templates\/spatial-gallery\/models\//);

      const otherRes = await POST(
        buildRequestWithFormData(
          { name: 'statue.glb', type: 'application/octet-stream', data: new Uint8Array(64) },
          new URLSearchParams({ folder: 'assets/media' })
        ) as never
      );
      expect(otherRes.status).toBe(400);
    });

    it('menutup bypass GIF/SVG wallpaper lewat alias dan sub-folder tanpa entitlement', async () => {
      validateAdminMock.mockResolvedValue(true);

      for (const aliasFolder of ['assets/wallpapers', 'templates/os-desktop/wallpapers']) {
        const res = await POST(
          buildRequestWithFormData(
            { name: 'bad.svg', type: 'image/svg+xml', data: new Uint8Array(32) },
            new URLSearchParams({ folder: aliasFolder })
          ) as never
        );
        expect(res.status).toBe(415);
      }

      requireTemplateEditorAccessMock.mockResolvedValueOnce(
        Response.json({ error: 'Template tidak termasuk dalam akses situs ini.' }, { status: 403 })
      );
      const subReq = buildRequestWithFormData(
        { name: 'wall.png', type: 'image/png', data: new Uint8Array(32) },
        new URLSearchParams({ folder: 'assets/wallpapers/custom' })
      );
      const subRes = await POST(subReq as never);
      expect(subRes.status).toBe(403);
      expect(subReq.formData).not.toHaveBeenCalled();
    });
  });
});
