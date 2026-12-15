import { beforeEach, describe, expect, it, vi } from 'vitest';

const { deleteFromR2Mock, isR2StorageConfiguredMock } = vi.hoisted(() => ({
  deleteFromR2Mock: vi.fn(),
  isR2StorageConfiguredMock: vi.fn(),
}));

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'default-site',
}));

vi.mock('@/lib/r2Storage', () => ({
  deleteFromR2: deleteFromR2Mock,
  isR2StorageConfigured: isR2StorageConfiguredMock,
}));

import { deleteStorageAsset, deleteStorageAssets } from '../storageCleanup';

describe('storageCleanup (siteId-aware)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isR2StorageConfiguredMock.mockReturnValue(true);
    deleteFromR2Mock.mockResolvedValue(undefined);
  });

  it('deletes assets under the provided siteId prefix even when SITE_ID differs', async () => {
    await deleteStorageAsset(
      'https://cdn.example.com/sites/client-1/wallpapers/w1.mp4',
      'AboutService',
      'client-1'
    );

    expect(deleteFromR2Mock).toHaveBeenCalledWith('sites/client-1/wallpapers/w1.mp4');
  });

  it('blocks cross-site deletion and traversal/backup paths', async () => {
    await deleteStorageAssets(
      [
        'https://cdn.example.com/sites/client-2/wallpapers/w1.mp4',
        'https://cdn.example.com/sites/client-1/backups/d1/snap.json',
        '/r2/sites/client-1/../secret.txt',
      ],
      'AboutService',
      'client-1'
    );

    expect(deleteFromR2Mock).not.toHaveBeenCalled();
  });
});
