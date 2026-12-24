import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/projects', () => ({
  allProjectsAsync: vi.fn().mockResolvedValue([
    { slug: 'karya-satu', status: 'published', updatedAt: '2026-01-01T00:00:00.000Z' },
    { slug: 'karya-draft', status: 'draft', updatedAt: '2026-01-01T00:00:00.000Z' },
  ]),
}));

vi.mock('@/lib/storefront', () => ({
  isStorefrontDeployment: vi.fn().mockReturnValue(true),
}));

import sitemap from '../sitemap';

describe('sitemap (T-112)', () => {
  it('menyertakan seluruh preview template storefront termasuk spatial-gallery dan leafthrough', async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls.some((u) => u.endsWith('/preview/os-desktop'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/preview/infinite-canvas'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/preview/spatial-gallery'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/preview/leafthrough'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/preview/depth-scroll'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/projects/karya-satu'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/projects/karya-draft'))).toBe(false);
  });
});
