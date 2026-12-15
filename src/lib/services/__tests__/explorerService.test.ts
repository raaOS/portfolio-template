import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyExplorerNode, ExplorerFile } from '@/types/explorer';

const getD1ValueMock = vi.fn();
const compareAndSetD1ValueMock = vi.fn();
const copyR2ObjectMock = vi.fn();
const deleteFromR2Mock = vi.fn();
const isR2StorageConfiguredMock = vi.fn();

vi.mock('@/lib/cloudflareD1', () => ({
  getD1Value: (...args: unknown[]) => getD1ValueMock(...args),
  compareAndSetD1Value: (...args: unknown[]) => compareAndSetD1ValueMock(...args),
}));

vi.mock('@/lib/r2Storage', () => ({
  buildR2PublicUrl: (key: string) => `https://cdn.example.com/${key}`,
  copyR2Object: (...args: unknown[]) => copyR2ObjectMock(...args),
  deleteFromR2: (...args: unknown[]) => deleteFromR2Mock(...args),
  isR2StorageConfigured: () => isR2StorageConfiguredMock(),
}));

async function loadExplorerService(siteId: string) {
  vi.resetModules();
  vi.stubEnv('CUSTOMER_SITE_ID', siteId);
  const mod = await import('../explorerService');
  return mod.explorerService;
}

describe('explorerService (T-034)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isR2StorageConfiguredMock.mockReturnValue(true);
    compareAndSetD1ValueMock.mockResolvedValue(true);
    copyR2ObjectMock.mockResolvedValue(undefined);
    deleteFromR2Mock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses assets/explorer for default-site and preserves .webp thumbnail extension on moveNode', async () => {
    const explorerService = await loadExplorerService('default-site');
    const fileNode: ExplorerFile = {
      id: 'file-1',
      type: 'file',
      name: 'demo.mp4',
      parentId: null,
      fileType: 'video',
      url: 'https://cdn.example.com/assets/explorer/root/demo-file1.mp4',
      storageKey: 'assets/explorer/root/demo-file1.mp4',
      thumbnailUrl: 'https://cdn.example.com/assets/explorer/root/demo-file1.webp',
      thumbnailKey: 'assets/explorer/root/demo-file1.webp',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const folderNode: AnyExplorerNode = {
      id: 'folder-2',
      type: 'folder',
      name: 'Projects',
      parentId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    getD1ValueMock.mockResolvedValue({
      nodes: {
        'file-1': fileNode,
        'folder-2': folderNode,
      },
    });

    const moved = (await explorerService.moveNode('file-1', 'folder-2')) as ExplorerFile;

    expect(moved.storageKey).toBe('assets/explorer/folder-2/demo-file1.mp4');
    expect(moved.thumbnailKey).toBe('assets/explorer/folder-2/demo-file1.webp');
    expect(copyR2ObjectMock).toHaveBeenCalledWith(
      'assets/explorer/root/demo-file1.webp',
      'assets/explorer/folder-2/demo-file1.webp'
    );
  });

  it('uses sites/<SITE_ID>/explorer for customer site and still recognizes legacy assets/explorer/ and assets/media/ prefixes', async () => {
    const explorerService = await loadExplorerService('client-abc');
    const legacyFile: ExplorerFile = {
      id: 'file-legacy',
      type: 'file',
      name: 'old.png',
      parentId: null,
      fileType: 'image',
      url: 'https://cdn.example.com/assets/media/old.png',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const oldExplorerFile: ExplorerFile = {
      id: 'file-old-exp',
      type: 'file',
      name: 'banner.png',
      parentId: null,
      fileType: 'image',
      url: 'https://cdn.example.com/assets/explorer/root/banner.png',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const folderNode: AnyExplorerNode = {
      id: 'folder-dest',
      type: 'folder',
      name: 'Dest',
      parentId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    getD1ValueMock.mockResolvedValue({
      nodes: {
        'file-legacy': legacyFile,
        'file-old-exp': oldExplorerFile,
        'folder-dest': folderNode,
      },
    });

    const movedLegacy = (await explorerService.moveNode('file-legacy', 'folder-dest')) as ExplorerFile;
    expect(movedLegacy.storageKey).toBe('sites/client-abc/explorer/folder-dest/old.png');

    const deleted = await explorerService.deleteNode('file-old-exp');
    expect(deleted.storageDeleted).toContain('assets/explorer/root/banner.png');
  });

  it('includes .webp sidecar key in deleteNode cleanup for video files', async () => {
    const explorerService = await loadExplorerService('client-xyz');
    const videoFile: ExplorerFile = {
      id: 'vid-1',
      type: 'file',
      name: 'reel.mp4',
      parentId: null,
      fileType: 'video',
      url: 'https://cdn.example.com/sites/client-xyz/explorer/root/reel-vid1.mp4',
      storageKey: 'sites/client-xyz/explorer/root/reel-vid1.mp4',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    getD1ValueMock.mockResolvedValue({
      nodes: { 'vid-1': videoFile },
    });

    const result = await explorerService.deleteNode('vid-1');

    expect(result.storageDeleted).toEqual(
      expect.arrayContaining([
        'sites/client-xyz/explorer/root/reel-vid1.mp4',
        'sites/client-xyz/explorer/root/reel-vid1-preview.mp4',
        'sites/client-xyz/explorer/root/reel-vid1.jpg',
        'sites/client-xyz/explorer/root/reel-vid1.webp',
      ])
    );
  });
});
