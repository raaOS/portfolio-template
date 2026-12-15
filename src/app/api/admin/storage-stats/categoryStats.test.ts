import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listR2ObjectKeysMock } = vi.hoisted(() => ({
  listR2ObjectKeysMock: vi.fn(),
}));

vi.mock('@/lib/r2Storage', () => ({
  listR2ObjectKeys: listR2ObjectKeysMock,
}));

import { buildCategory } from './categoryStats';

describe('categoryStats buildCategory video-posters/ and video-previews/', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('recognizes presigned video-posters and video-previews as sidecars without flagging orphans', async () => {
    listR2ObjectKeysMock.mockResolvedValueOnce([
      'sites/site-1/projects/videos/123-demo.mp4',
      'sites/site-1/projects/video-posters/123-demo.jpg',
      'sites/site-1/projects/video-previews/123-demo.mp4',
    ]);

    const stats = await buildCategory({
      id: 'projects',
      label: 'Project Assets',
      prefix: 'sites/site-1/projects/',
      includeVideoSidecars: true,
      references: [
        {
          url: '/r2/sites/site-1/projects/videos/123-demo.mp4',
          storagePath: 'sites/site-1/projects/videos/123-demo.mp4',
        },
      ],
    });

    expect(stats.orphans).toBe(0);
    expect(stats.dangling).toBe(0);
    expect(stats.sidecarCount).toBe(2);
  });
});
