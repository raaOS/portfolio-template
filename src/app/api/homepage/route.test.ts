import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { loadHomepageDataMock, queryD1Mock, resolveRequestSiteIdMock, assertKnownSiteMock } =
  vi.hoisted(() => ({
    loadHomepageDataMock: vi.fn(),
    queryD1Mock: vi.fn(),
    resolveRequestSiteIdMock: vi.fn(),
    assertKnownSiteMock: vi.fn(),
  }));

vi.mock('@/lib/loaders', () => ({
  loadHomepageData: loadHomepageDataMock,
}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
}));

vi.mock('@/lib/admin/siteRequestContext', () => ({
  resolveRequestSiteId: resolveRequestSiteIdMock,
  assertKnownSite: assertKnownSiteMock,
  SiteContextError: class extends Error {
    constructor(message: string, public readonly status = 400) {
      super(message);
    }
  },
}));

import { GET } from './route';

describe('GET /api/homepage — filter proyek sesuai template aktif', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveRequestSiteIdMock.mockResolvedValue('site-1');
    assertKnownSiteMock.mockResolvedValue({ id: 'site-1', slug: 'site-1' });
    loadHomepageDataMock.mockResolvedValue({
      aboutData: {},
      projects: [
        { id: 'p-all' },
        { id: 'p-os', visibleTemplates: ['os-desktop'] },
        { id: 'p-leaf', visibleTemplates: ['leafthrough'] },
      ],
      experienceData: { workExperience: [], events: [] },
      hardSkillsData: { skills: [] },
      testimonialsData: { testimonials: [] },
      contactData: {},
    });
  });

  it('menyaring proyek yang disembunyikan dari active_template_key', async () => {
    queryD1Mock.mockResolvedValue([{ active_template_key: 'os-desktop' }]);

    const res = await GET(new NextRequest('http://localhost/api/homepage'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.projects.map((p: { id: string }) => p.id)).toEqual(['p-all', 'p-os']);
  });
});
