import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getDataMock,
  saveDataMock,
  deleteStorageAssetMock,
  deleteStorageAssetsMock,
  dbOnceMock,
} = vi.hoisted(() => ({
  getDataMock: vi.fn(),
  saveDataMock: vi.fn(),
  deleteStorageAssetMock: vi.fn(),
  deleteStorageAssetsMock: vi.fn(),
  dbOnceMock: vi.fn(),
}));

vi.mock('@/lib/services/contentService', () => ({
  ContentService: class {
    getData = getDataMock;
    saveData = saveDataMock;
  },
}));

vi.mock('@/lib/services/storageCleanup', () => ({
  deleteStorageAsset: deleteStorageAssetMock,
  deleteStorageAssets: deleteStorageAssetsMock,
}));

vi.mock('@/lib/database', () => ({
  db: {
    ref: () => ({
      once: dbOnceMock,
    }),
  },
}));

import { aboutService } from '../aboutService';
import { hardSkillService } from '../hardSkillService';
import { testimonialService } from '../testimonialService';

describe('T-069: media cleanup ordering, sidecar expansion, and siteId forwarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deleteStorageAssetMock.mockResolvedValue(undefined);
    deleteStorageAssetsMock.mockResolvedValue(undefined);
  });

  it('aboutService expands video sidecars and passes siteId when removing a video wallpaper', async () => {
    getDataMock.mockResolvedValueOnce({
      hero: { title: 'Hi', backgroundTrail: [] },
      professional: { motto: { badge: '', quote: '' }, bio: { content: '' } },
      softSkills: { title: '', skills: [] },
      wallpaperConfig: {
        activeWallpaperId: 'w1',
        collection: [
          {
            id: 'w1',
            url: '/r2/sites/site-x/wallpapers/clip.mp4',
            posterUrl: '/r2/sites/site-x/wallpapers/clip.jpg',
          },
        ],
      },
    });
    saveDataMock.mockResolvedValueOnce(true);

    await aboutService.updateAboutData(
      {
        wallpaperConfig: {
          activeWallpaperId: '',
          collection: [],
        },
      },
      'site-x'
    );

    expect(deleteStorageAssetsMock).toHaveBeenCalledTimes(1);
    const [urls, label, siteId] = deleteStorageAssetsMock.mock.calls[0];
    expect(urls).toEqual(
      expect.arrayContaining([
        '/r2/sites/site-x/wallpapers/clip.mp4',
        '/r2/sites/site-x/wallpapers/clip-preview.mp4',
        '/r2/sites/site-x/wallpapers/clip.jpg',
        '/r2/sites/site-x/wallpapers/clip.webp',
      ])
    );
    expect(label).toBe('AboutService');
    expect(siteId).toBe('site-x');
  });

  it('hardSkillService saves D1 before deleting R2 and aborts R2 delete on save failure', async () => {
    const callOrder: string[] = [];
    getDataMock.mockResolvedValueOnce({
      skills: [
        {
          id: 'sk-1',
          name: 'Figma',
          iconUrl: '/r2/sites/site-y/icons-library/figma.webp',
        },
      ],
    });
    saveDataMock.mockImplementationOnce(async () => {
      callOrder.push('save');
      return false;
    });
    deleteStorageAssetMock.mockImplementationOnce(async () => {
      callOrder.push('deleteR2');
    });

    await expect(hardSkillService.deleteHardSkill('sk-1', 'site-y')).rejects.toThrow(
      'Failed to delete hard skill'
    );
    expect(deleteStorageAssetMock).not.toHaveBeenCalled();

    callOrder.length = 0;
    getDataMock.mockResolvedValueOnce({
      skills: [
        {
          id: 'sk-1',
          name: 'Figma',
          iconUrl: '/r2/sites/site-y/icons-library/figma.webp',
        },
      ],
    });
    saveDataMock.mockImplementationOnce(async () => {
      callOrder.push('save');
      return true;
    });

    await expect(hardSkillService.deleteHardSkill('sk-1', 'site-y')).resolves.toBe(true);
    expect(callOrder).toEqual(['save', 'deleteR2']);
    expect(deleteStorageAssetMock).toHaveBeenCalledWith(
      '/r2/sites/site-y/icons-library/figma.webp',
      'HardSkillService',
      'site-y'
    );
  });

  it('testimonialService saves D1 before deleting R2 and passes siteId', async () => {
    const callOrder: string[] = [];
    dbOnceMock.mockResolvedValue({
      val: () => ({
        testimonials: [
          {
            id: 't-1',
            name: 'Budi',
            messages: [{ id: 'm1', imageSrc: '/r2/sites/site-z/media/avatar.jpg' }],
          },
        ],
      }),
    });

    saveDataMock.mockImplementationOnce(async () => {
      callOrder.push('save');
      return false;
    });
    deleteStorageAssetsMock.mockImplementationOnce(async () => {
      callOrder.push('deleteR2');
    });

    await expect(testimonialService.deleteTestimonial('t-1', 'site-z')).rejects.toThrow(
      'Failed to delete testimonial'
    );
    expect(deleteStorageAssetsMock).not.toHaveBeenCalled();

    callOrder.length = 0;
    saveDataMock.mockImplementationOnce(async () => {
      callOrder.push('save');
      return true;
    });

    await expect(testimonialService.deleteTestimonial('t-1', 'site-z')).resolves.toBe(true);
    expect(callOrder).toEqual(['save', 'deleteR2']);
    expect(deleteStorageAssetsMock).toHaveBeenCalledWith(
      ['/r2/sites/site-z/media/avatar.jpg'],
      'TestimonialService',
      'site-z'
    );
  });
});
