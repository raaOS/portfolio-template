import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getProjectsSqlMock,
  validateAdminRequestMock,
  canRenderPreviewTemplateMock,
} = vi.hoisted(() => ({
  getProjectsSqlMock: vi.fn(),
  validateAdminRequestMock: vi.fn(),
  canRenderPreviewTemplateMock: vi.fn(),
}));

vi.mock('@/lib/services/project/projectSqlService', () => ({
  projectSqlService: {
    getProjectsSql: getProjectsSqlMock,
  },
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminRequestMock,
}));

vi.mock('@/lib/templates/previewAccess', () => ({
  canRenderPreviewTemplate: canRenderPreviewTemplateMock,
}));

vi.mock('@/lib/admin/projectSiteContext', () => ({
  resolveProjectSiteId: () => 'site-a',
  enforceProjectCreateQuota: vi.fn(),
  ProjectQuotaError: class extends Error {},
}));

vi.mock('@/lib/admin/siteMutationAuth', () => ({
  validateSiteMutationRequest: vi.fn(),
}));

vi.mock('@/lib/urlResolver', () => ({
  resolveProjectMediaUrls: <T,>(items: T) => items,
}));

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'site-a',
}));

vi.mock('@/lib/ownerMode', () => ({
  isOwnerMode: () => false,
}));

vi.mock('@/lib/database', () => ({
  db: { ref: vi.fn() },
}));

vi.mock('@/lib/admin/siteRequestContext', () => ({
  revalidateSiteProjectPaths: vi.fn(),
}));

import { GET as getOsProjects } from './os-desktop/projects/route';
import { GET as getCanvasProjects } from './infinite-canvas/projects/route';

describe('GET /api/templates/*/projects — entitlement & visibility guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    validateAdminRequestMock.mockResolvedValue(false);
    canRenderPreviewTemplateMock.mockResolvedValue(true);
    getProjectsSqlMock.mockResolvedValue({
      lastUpdated: '2026-12-18T00:00:00.000Z',
      projects: [
        { id: 'p-all' },
        { id: 'p-os', visibleTemplates: ['os-desktop'] },
        { id: 'p-canvas', visibleTemplates: ['infinite-canvas'] },
      ],
    });
  });

  it('menolak akses publik bila template belum dimiliki situs (403)', async () => {
    canRenderPreviewTemplateMock.mockResolvedValue(false);

    const res = await getCanvasProjects(
      new NextRequest('http://localhost/api/templates/infinite-canvas/projects')
    );
    expect(res.status).toBe(403);
    expect(getProjectsSqlMock).not.toHaveBeenCalled();
  });

  it('menyaring proyek publik sesuai template masing-masing', async () => {
    const osRes = await getOsProjects(
      new NextRequest('http://localhost/api/templates/os-desktop/projects')
    );
    const osBody = await osRes.json();
    expect(osRes.status).toBe(200);
    expect(osBody.data.projects.map((p: { id: string }) => p.id)).toEqual(['p-all', 'p-os']);

    const canvasRes = await getCanvasProjects(
      new NextRequest('http://localhost/api/templates/infinite-canvas/projects')
    );
    const canvasBody = await canvasRes.json();
    expect(canvasRes.status).toBe(200);
    expect(canvasBody.data.projects.map((p: { id: string }) => p.id)).toEqual([
      'p-all',
      'p-canvas',
    ]);
  });
});
