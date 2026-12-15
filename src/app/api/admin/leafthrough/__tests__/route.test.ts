import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';

const {
  validateSiteMutationRequestMock,
  requireTemplateEditorAccessMock,
  getMagazineStateMock,
  saveMagazineDraftMock,
  publishMagazineMock,
  resetMagazineMock,
  revalidateSiteContentPathsMock,
  logAdminActivityMock,
} = vi.hoisted(() => ({
  validateSiteMutationRequestMock: vi.fn(),
  requireTemplateEditorAccessMock: vi.fn(),
  getMagazineStateMock: vi.fn(),
  saveMagazineDraftMock: vi.fn(),
  publishMagazineMock: vi.fn(),
  resetMagazineMock: vi.fn(),
  revalidateSiteContentPathsMock: vi.fn(),
  logAdminActivityMock: vi.fn(),
}));

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'site-test',
}));

vi.mock('@/lib/admin/siteMutationAuth', () => ({
  validateSiteMutationRequest: validateSiteMutationRequestMock,
}));

vi.mock('@/lib/templates/previewAccess', () => ({
  requireTemplateEditorAccess: requireTemplateEditorAccessMock,
}));

vi.mock('@/lib/admin/siteRequestContext', () => ({
  revalidateSiteContentPaths: revalidateSiteContentPathsMock,
}));

vi.mock('@/lib/services/auditLogger', () => ({
  logAdminActivity: logAdminActivityMock,
}));

vi.mock('@/lib/services/magazineLayoutService', () => ({
  getMagazineState: getMagazineStateMock,
  saveMagazineDraft: saveMagazineDraftMock,
  publishMagazine: publishMagazineMock,
  resetMagazine: resetMagazineMock,
}));

import { GET, PUT } from '../route';
import { POST as PUBLISH_POST } from '../publish/route';
import { POST as RESET_POST } from '../reset/route';

function makeRequest(url: string, method: 'GET' | 'PUT' | 'POST', body?: string): NextRequest {
  return new NextRequest(url, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body,
  });
}

describe('/api/admin/leafthrough routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    validateSiteMutationRequestMock.mockResolvedValue({ role: 'admin' });
    requireTemplateEditorAccessMock.mockResolvedValue(null);
    logAdminActivityMock.mockResolvedValue(undefined);
    revalidateSiteContentPathsMock.mockResolvedValue(undefined);
  });

  it('menolak request tanpa entitlement leafthrough (403)', async () => {
    const { NextResponse } = await import('next/server');
    requireTemplateEditorAccessMock.mockImplementation(async () =>
      NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    );

    expect((await GET(makeRequest('http://localhost/api/admin/leafthrough', 'GET'))).status).toBe(
      403
    );
    expect(
      (
        await PUT(
          makeRequest('http://localhost/api/admin/leafthrough', 'PUT', JSON.stringify({}))
        )
      ).status
    ).toBe(403);
    expect(
      (
        await PUBLISH_POST(
          makeRequest('http://localhost/api/admin/leafthrough/publish', 'POST', JSON.stringify({}))
        )
      ).status
    ).toBe(403);
    expect(
      (
        await RESET_POST(
          makeRequest('http://localhost/api/admin/leafthrough/reset', 'POST', JSON.stringify({}))
        )
      ).status
    ).toBe(403);
    expect(requireTemplateEditorAccessMock).toHaveBeenCalledWith('site-test', 'leafthrough');
  });

  it('menolak request tanpa sesi admin (401)', async () => {
    validateSiteMutationRequestMock.mockResolvedValue(null);

    expect((await GET(makeRequest('http://localhost/api/admin/leafthrough', 'GET'))).status).toBe(401);
    expect(
      (
        await PUT(
          makeRequest('http://localhost/api/admin/leafthrough', 'PUT', JSON.stringify({}))
        )
      ).status
    ).toBe(401);
    expect(
      (
        await PUBLISH_POST(
          makeRequest('http://localhost/api/admin/leafthrough/publish', 'POST', JSON.stringify({}))
        )
      ).status
    ).toBe(401);
    expect(
      (
        await RESET_POST(
          makeRequest('http://localhost/api/admin/leafthrough/reset', 'POST', JSON.stringify({}))
        )
      ).status
    ).toBe(401);
  });

  it('GET mengembalikan state majalah', async () => {
    const state = {
      draft: createScaffoldDoc({ siteName: 'Test' }),
      published: null,
      version: 1,
    };
    getMagazineStateMock.mockResolvedValue(state);

    const res = await GET(makeRequest('http://localhost/api/admin/leafthrough', 'GET'));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.version).toBe(1);
    expect(json.draft.pages).toHaveLength(4);
  });

  it('PUT menolak payload > 256 KB (413), JSON rusak (400), dan baseVersion invalid (400)', async () => {
    const oversized = 'x'.repeat(256 * 1024 + 10);
    const resBig = await PUT(makeRequest('http://localhost/api/admin/leafthrough', 'PUT', oversized));
    expect(resBig.status).toBe(413);

    const resBadJson = await PUT(
      makeRequest('http://localhost/api/admin/leafthrough', 'PUT', '{invalid')
    );
    expect(resBadJson.status).toBe(400);

    const resBadVer = await PUT(
      makeRequest(
        'http://localhost/api/admin/leafthrough',
        'PUT',
        JSON.stringify({ doc: {}, baseVersion: -1 })
      )
    );
    expect(resBadVer.status).toBe(400);
  });

  it('PUT menyimpan draft dan mencatat audit log', async () => {
    const draft = createScaffoldDoc({ siteName: 'Updated' });
    saveMagazineDraftMock.mockResolvedValue({
      ok: true,
      state: { draft, published: null, version: 2 },
    });

    const res = await PUT(
      makeRequest(
        'http://localhost/api/admin/leafthrough',
        'PUT',
        JSON.stringify({ doc: draft, baseVersion: 1 })
      )
    );
    expect(res.status).toBe(200);
    expect(saveMagazineDraftMock).toHaveBeenCalledWith(draft, 1);
    expect(logAdminActivityMock).toHaveBeenCalledWith(expect.anything(), 'Magazine draft saved');
  });

  it('POST /publish meneruskan status error 400/409 dan merevalidasi saat berhasil', async () => {
    publishMagazineMock.mockResolvedValueOnce({
      ok: false,
      status: 400,
      error: 'Draft belum bisa dipublish.',
      issues: ['Jumlah halaman harus genap'],
    });
    const resFail = await PUBLISH_POST(
      makeRequest(
        'http://localhost/api/admin/leafthrough/publish',
        'POST',
        JSON.stringify({ baseVersion: 2 })
      )
    );
    expect(resFail.status).toBe(400);

    const doc = createScaffoldDoc({ siteName: 'Live' });
    publishMagazineMock.mockResolvedValueOnce({
      ok: true,
      state: { draft: doc, published: doc, version: 3 },
      warnings: [],
    });
    const resOk = await PUBLISH_POST(
      makeRequest(
        'http://localhost/api/admin/leafthrough/publish',
        'POST',
        JSON.stringify({ baseVersion: 2 })
      )
    );
    expect(resOk.status).toBe(200);
    expect(revalidateSiteContentPathsMock).toHaveBeenCalledWith('site-test', [
      '/',
      '/preview/leafthrough',
    ]);
  });

  it('POST /reset memvalidasi target dan memanggil resetMagazine', async () => {
    const badTarget = await RESET_POST(
      makeRequest(
        'http://localhost/api/admin/leafthrough/reset',
        'POST',
        JSON.stringify({ target: 'other', baseVersion: 1 })
      )
    );
    expect(badTarget.status).toBe(400);

    const doc = createScaffoldDoc({ siteName: 'Reset' });
    resetMagazineMock.mockResolvedValue({
      ok: true,
      state: { draft: doc, published: null, version: 4 },
    });
    const okRes = await RESET_POST(
      makeRequest(
        'http://localhost/api/admin/leafthrough/reset',
        'POST',
        JSON.stringify({ target: 'scaffold', baseVersion: 3 })
      )
    );
    expect(okRes.status).toBe(200);
    expect(resetMagazineMock).toHaveBeenCalledWith('scaffold', 3);
  });
});
