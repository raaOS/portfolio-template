import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  validateAdminRequestMock,
  isConfiguredMock,
  missingKeysMock,
  createPresignedMock,
  resolveRequestSiteIdMock,
  getAdminSiteContextMock,
  enforceSiteStorageQuotaMock,
  requireTemplateEditorAccessMock,
  ProjectQuotaErrorMock,
} = vi.hoisted(() => {
  class ProjectQuotaError extends Error {
    constructor(
      message: string,
      public readonly errorCode: string,
      public readonly details?: Record<string, unknown>
    ) {
      super(message);
    }
  }
  return {
    validateAdminRequestMock: vi.fn(),
    isConfiguredMock: vi.fn(),
    missingKeysMock: vi.fn(),
    createPresignedMock: vi.fn(),
    resolveRequestSiteIdMock: vi.fn(),
    getAdminSiteContextMock: vi.fn(),
    enforceSiteStorageQuotaMock: vi.fn(),
    requireTemplateEditorAccessMock: vi.fn(),
    ProjectQuotaErrorMock: ProjectQuotaError,
  };
});

vi.mock('@/lib/admin/siteMutationAuth', () => ({
  validateSiteMutationRequest: validateAdminRequestMock,
}));

vi.mock('@/lib/admin/siteRequestContext', () => ({
  assertKnownSite: vi.fn().mockResolvedValue({ id: 'default-site', slug: null }),
  resolveRequestSiteId: resolveRequestSiteIdMock,
  stripSiteContext: (body: unknown) => body,
  SiteContextError: class SiteContextError extends Error {
    constructor(message: string, public readonly status = 400) {
      super(message);
    }
  },
}));

vi.mock('@/lib/admin/projectSiteContext', () => ({
  getAdminSiteContext: getAdminSiteContextMock,
  ProjectQuotaError: ProjectQuotaErrorMock,
}));

vi.mock('@/lib/product/siteStorageUsage', () => ({
  enforceSiteStorageQuota: enforceSiteStorageQuotaMock,
}));

vi.mock('@/lib/r2Storage', () => ({
  createR2PresignedPutUrl: createPresignedMock,
  getMissingR2EnvKeys: missingKeysMock,
  isR2StorageConfigured: isConfiguredMock,
}));

vi.mock('@/lib/templates/previewAccess', () => ({
  requireTemplateEditorAccess: requireTemplateEditorAccessMock,
}));

import { POST } from './route';

function buildRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost/api/upload/presign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/upload/presign', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    isConfiguredMock.mockReturnValue(true);
    missingKeysMock.mockReturnValue([]);
    resolveRequestSiteIdMock.mockResolvedValue('default-site');
    getAdminSiteContextMock.mockResolvedValue({
      siteId: 'site-1',
      slug: 'site-1',
      status: 'active',
      quota: { storageMb: 500, projectLimit: 5, mediaPerProject: 10 },
    });
    enforceSiteStorageQuotaMock.mockResolvedValue({ available: true });
    requireTemplateEditorAccessMock.mockResolvedValue(null);
  });

  it('blocks unauthenticated requests', async () => {
    validateAdminRequestMock.mockResolvedValue(false);

    const response = await POST(buildRequest({}) as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 503 when R2 is not configured (deferred R2)', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    isConfiguredMock.mockReturnValue(false);

    const response = await POST(buildRequest({ folder: 'wallpapers' }) as never);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error).toContain('Media belum diaktifkan');
  });

  it('rejects when folder is not allowed', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    isConfiguredMock.mockReturnValue(true);

    const response = await POST(
      buildRequest({ folder: 'malicious', filename: 'test.mp4' }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain('tidak diizinkan');
  });

  it('rejects non-video content types', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    isConfiguredMock.mockReturnValue(true);

    const response = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'test.jpg',
        contentType: 'image/jpeg',
        size: 1024,
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain('hanya untuk video');
  });

  it('rejects oversized files', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    isConfiguredMock.mockReturnValue(true);

    const response = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'test.mp4',
        contentType: 'video/mp4',
        size: 100 * 1024 * 1024,
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain('max');
  });

  it('rejects invalid JSON body', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    isConfiguredMock.mockReturnValue(true);

    const request = new NextRequest('http://localhost/api/upload/presign', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'not json',
    });

    const response = await POST(request as never);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('Invalid JSON body');
  });

  it('returns presigned URL for valid video upload', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    isConfiguredMock.mockReturnValue(true);
    createPresignedMock.mockResolvedValue({
      uploadUrl: 'https://r2.example.com/upload?signed=abc123',
      publicUrl: 'https://public.example.com/file.mp4',
      key: 'assets/wallpapers/123-test.mp4',
      cacheControl: 'public, max-age=31536000, immutable',
      expiresInSeconds: 600,
    });

    const response = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'my-video.mp4',
        contentType: 'video/mp4',
        size: 10485760,
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.uploadUrl).toContain('signed');
    expect(body.publicUrl).toBeDefined();
    expect(body.key).toContain('assets/wallpapers/');
  });

  it('rejects disallowed video MIME types outside allowlist', async () => {
    validateAdminRequestMock.mockResolvedValue(true);

    const response = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'clip.avi',
        contentType: 'video/x-msvideo',
        size: 1024,
      }) as never
    );

    expect(response.status).toBe(400);
    expect(createPresignedMock).not.toHaveBeenCalled();
  });

  it('enforces site storage quota for tenant sites before issuing presign URL', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    resolveRequestSiteIdMock.mockResolvedValue('site-1');
    enforceSiteStorageQuotaMock.mockRejectedValue(
      new ProjectQuotaErrorMock('Storage quota exceeded', 'STORAGE_LIMIT_EXCEEDED', { limitMb: 500 })
    );

    const response = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'video.mp4',
        contentType: 'video/mp4',
        size: 10485760,
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.errorCode).toBe('STORAGE_LIMIT_EXCEEDED');
    expect(createPresignedMock).not.toHaveBeenCalled();
  });

  it('mengarahkan presign wallpaper tenant ke templates/os-desktop/wallpapers dan menolak tanpa entitlement', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    resolveRequestSiteIdMock.mockResolvedValue('site-1');
    createPresignedMock.mockResolvedValue({
      uploadUrl: 'https://r2.example.com/upload?signed=ok',
      publicUrl: '/r2/sites/site-1/templates/os-desktop/wallpapers/hero.mp4',
      key: 'sites/site-1/templates/os-desktop/wallpapers/123-hero.mp4',
      cacheControl: 'public, max-age=31536000, immutable',
      expiresInSeconds: 600,
    });

    const okRes = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'hero.mp4',
        contentType: 'video/mp4',
        size: 1024,
      }) as never
    );
    expect(okRes.status).toBe(200);
    expect(createPresignedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        key: expect.stringMatching(/^sites\/site-1\/templates\/os-desktop\/wallpapers\//),
      })
    );

    requireTemplateEditorAccessMock.mockResolvedValueOnce(
      Response.json({ error: 'Template tidak termasuk dalam akses situs ini.' }, { status: 403 })
    );
    const deniedRes = await POST(
      buildRequest({
        folder: 'wallpapers',
        filename: 'hero.mp4',
        contentType: 'video/mp4',
        size: 1024,
      }) as never
    );
    expect(deniedRes.status).toBe(403);
  });
});
