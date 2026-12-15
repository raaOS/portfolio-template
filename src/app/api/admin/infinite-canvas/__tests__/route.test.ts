import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  validateSiteMutationRequestMock,
  requireTemplateEditorAccessMock,
  logAdminActivityMock,
  revalidateSiteContentPathsMock,
  getCanvasStateMock,
  saveCanvasDraftMock,
  publishCanvasMock,
  resetCanvasMock,
} = vi.hoisted(() => ({
  validateSiteMutationRequestMock: vi.fn(),
  requireTemplateEditorAccessMock: vi.fn(),
  logAdminActivityMock: vi.fn(),
  revalidateSiteContentPathsMock: vi.fn(),
  getCanvasStateMock: vi.fn(),
  saveCanvasDraftMock: vi.fn(),
  publishCanvasMock: vi.fn(),
  resetCanvasMock: vi.fn(),
}));

vi.mock('@/crud/shared/config', () => ({ SITE_ID: 'site-test' }));
vi.mock('@/lib/admin/siteMutationAuth', () => ({
  validateSiteMutationRequest: validateSiteMutationRequestMock,
}));
vi.mock('@/lib/templates/previewAccess', () => ({
  requireTemplateEditorAccess: requireTemplateEditorAccessMock,
}));
vi.mock('@/lib/services/auditLogger', () => ({ logAdminActivity: logAdminActivityMock }));
vi.mock('@/lib/admin/siteRequestContext', () => ({
  revalidateSiteContentPaths: revalidateSiteContentPathsMock,
}));
vi.mock('@/lib/services/infiniteCanvasLayoutService', () => ({
  getCanvasState: getCanvasStateMock,
  saveCanvasDraft: saveCanvasDraftMock,
  publishCanvas: publishCanvasMock,
  resetCanvas: resetCanvasMock,
}));

import { GET, PUT } from '../route';
import { POST as publishPOST } from '../publish/route';
import { POST as resetPOST } from '../reset/route';

const STATE = {
  draft: { cards: [], initialZoom: 0.85, gridStyle: 'dots' },
  published: null,
  version: 3,
  migrated: false,
};

function request(method: string, body?: unknown, url = 'http://localhost/api/admin/infinite-canvas') {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  validateSiteMutationRequestMock.mockResolvedValue({ role: 'admin' });
  requireTemplateEditorAccessMock.mockResolvedValue(null);
  logAdminActivityMock.mockResolvedValue(undefined);
  revalidateSiteContentPathsMock.mockResolvedValue(undefined);
  getCanvasStateMock.mockResolvedValue(STATE);
  saveCanvasDraftMock.mockResolvedValue({ ok: true, state: STATE });
  publishCanvasMock.mockResolvedValue({ ok: true, state: STATE });
  resetCanvasMock.mockResolvedValue({ ok: true, state: STATE });
});

describe('GET /api/admin/infinite-canvas', () => {
  it('menolak tanpa sesi admin', async () => {
    validateSiteMutationRequestMock.mockResolvedValue(null);
    const res = await GET(request('GET'));
    expect(res.status).toBe(401);
  });

  it('menolak (403) di semua endpoint bila tidak punya entitlement infinite-canvas', async () => {
    const { NextResponse } = await import('next/server');
    requireTemplateEditorAccessMock.mockImplementation(async () =>
      NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    );

    expect((await GET(request('GET'))).status).toBe(403);
    expect((await PUT(request('PUT', { doc: STATE.draft, baseVersion: 0 }))).status).toBe(403);
    expect(
      (
        await publishPOST(
          request('POST', { baseVersion: 0 }, 'http://localhost/api/admin/infinite-canvas/publish')
        )
      ).status
    ).toBe(403);
    expect(
      (
        await resetPOST(
          request(
            'POST',
            { target: 'scaffold', baseVersion: 0 },
            'http://localhost/api/admin/infinite-canvas/reset'
          )
        )
      ).status
    ).toBe(403);
    expect(requireTemplateEditorAccessMock).toHaveBeenCalledWith('site-test', 'infinite-canvas');
  });

  it('mengembalikan state draft', async () => {
    const res = await GET(request('GET'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.state.version).toBe(3);
  });
});

describe('PUT /api/admin/infinite-canvas', () => {
  it('menolak tanpa sesi admin', async () => {
    validateSiteMutationRequestMock.mockResolvedValue(null);
    const res = await PUT(request('PUT', { doc: STATE.draft, baseVersion: 0 }));
    expect(res.status).toBe(401);
  });

  it('menolak body terlalu besar (413)', async () => {
    const res = await PUT(
      request('PUT', { doc: STATE.draft, baseVersion: 0, pad: 'x'.repeat(300000) })
    );
    expect(res.status).toBe(413);
  });

  it('menolak baseVersion tidak valid', async () => {
    const res = await PUT(request('PUT', { doc: STATE.draft, baseVersion: 'x' }));
    expect(res.status).toBe(400);
  });

  it('meneruskan konflik versi (409)', async () => {
    saveCanvasDraftMock.mockResolvedValue({
      ok: false,
      status: 409,
      error: 'Konflik versi.',
    });
    const res = await PUT(request('PUT', { doc: STATE.draft, baseVersion: 0 }));
    expect(res.status).toBe(409);
  });

  it('menyimpan draft + audit', async () => {
    const res = await PUT(request('PUT', { doc: STATE.draft, baseVersion: 0 }));
    expect(res.status).toBe(200);
    expect(saveCanvasDraftMock).toHaveBeenCalledWith(STATE.draft, 0, 'site-test');
    expect(logAdminActivityMock).toHaveBeenCalled();
  });
});

describe('POST /api/admin/infinite-canvas/publish', () => {
  it('menolak baseVersion invalid', async () => {
    const res = await publishPOST(
      request('POST', { baseVersion: -1 }, 'http://localhost/api/admin/infinite-canvas/publish')
    );
    expect(res.status).toBe(400);
  });

  it('publish sukses + revalidate', async () => {
    const res = await publishPOST(
      request('POST', { baseVersion: 3 }, 'http://localhost/api/admin/infinite-canvas/publish')
    );
    expect(res.status).toBe(200);
    expect(revalidateSiteContentPathsMock).toHaveBeenCalledWith('site-test', [
      '/',
      '/preview/infinite-canvas',
    ]);
  });
});

describe('POST /api/admin/infinite-canvas/reset', () => {
  it('menolak target tidak dikenal', async () => {
    const res = await resetPOST(
      request('POST', { target: 'hapus', baseVersion: 0 }, 'http://localhost/api/admin/infinite-canvas/reset')
    );
    expect(res.status).toBe(400);
  });

  it('reset published + revalidate', async () => {
    const res = await resetPOST(
      request(
        'POST',
        { target: 'published', baseVersion: 3 },
        'http://localhost/api/admin/infinite-canvas/reset'
      )
    );
    expect(res.status).toBe(200);
    expect(revalidateSiteContentPathsMock).toHaveBeenCalled();
  });
});
