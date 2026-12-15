import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'site-123',
}));

import { fetchLocalMediaAsBase64 } from './media-helper';

describe('fetchLocalMediaAsBase64', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('allows site-scoped /r2/sites/{SITE_ID}/ paths', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'image/png', 'content-length': '3' }),
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchLocalMediaAsBase64(
      '/r2/sites/site-123/projects/cover.png',
      'https://example.com/api/ai/generate-details'
    );

    expect(res.mimeType).toBe('image/png');
    expect(res.base64Data).toBe(Buffer.from([1, 2, 3]).toString('base64'));
    vi.unstubAllGlobals();
  });

  it.each([
    '/r2/assets/../secret.png',
    '/r2/assets/%2e%2e/secret.png',
    '/r2/assets\\secret.png',
    '/r2/assets//evil.png',
    '/r2/sites/site-123/backups/d1.json',
    '/r2/sites/other-site/projects/cover.png',
  ])('rejects traversal, backup, and cross-site path %s', async (badPath) => {
    await expect(
      fetchLocalMediaAsBase64(badPath, 'https://example.com/api/ai/generate-details')
    ).rejects.toThrow(/Unsupported local media path/);
  });
});
