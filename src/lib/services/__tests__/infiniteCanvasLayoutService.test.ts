import { beforeEach, describe, expect, it, vi } from 'vitest';

const { store, getSiteSettingMock, commitVersionedSiteSettingsMock, loadHomepageDataMock } =
  vi.hoisted(() => {
    const store = new Map<string, unknown>();
    return {
      store,
      getSiteSettingMock: vi.fn(async (_siteId: string, key: string) => store.get(key) ?? null),
      commitVersionedSiteSettingsMock: vi.fn(
        async (params: {
          siteId: string;
          versionKey: string;
          expectedVersion: number;
          nextVersion: number;
          entries: Array<{ key: string; value: unknown }>;
        }) => {
          const current = store.get(params.versionKey);
          const currentVersion = typeof current === 'number' ? current : 0;
          if (currentVersion !== params.expectedVersion) {
            return false;
          }
          for (const entry of params.entries) {
            store.set(entry.key, structuredClone(entry.value));
          }
          store.set(params.versionKey, params.nextVersion);
          return true;
        }
      ),
      loadHomepageDataMock: vi.fn(),
    };
  });

vi.mock('@/crud/shared/settings/site', () => ({
  getSiteSetting: getSiteSettingMock,
  commitVersionedSiteSettings: commitVersionedSiteSettingsMock,
}));

vi.mock('@/lib/loaders', () => ({
  loadHomepageData: loadHomepageDataMock,
}));

import {
  CANVAS_SETTING_KEYS,
  getCanvasState,
  getPublishedCanvasSafe,
  publishCanvas,
  resetCanvas,
  saveCanvasDraft,
} from '../infiniteCanvasLayoutService';
import type { InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';

const EMPTY_DOC: InfiniteCanvasDoc = { cards: [], initialZoom: 0.85, gridStyle: 'dots' };

const VALID_DOC: InfiniteCanvasDoc = {
  cards: [
    { projectId: 'p1', x: 10, y: 20, rotate: 5 },
    { projectId: 'p2', x: -30, y: 40, rotate: -6, attachment: 'tape' },
  ],
  initialZoom: 0.7,
  gridStyle: 'grid',
};

beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
  loadHomepageDataMock.mockResolvedValue({
    projects: [
      { id: 'p1', status: 'published' },
      { id: 'p2', status: 'published' },
    ],
    aboutData: {
      desktopPreferences: {
        iconPositions: { 'canvas-p1': { x: 50, y: 60, rotate: 9, attachment: 'pin' } },
      },
      infiniteCanvasConfig: { initialZoom: 0.6 },
    },
  });
});

describe('infiniteCanvasLayoutService', () => {
  it('GET pertama memigrasikan data lama tanpa menulis', async () => {
    const state = await getCanvasState('site-1');

    expect(state.migrated).toBe(true);
    expect(state.version).toBe(0);
    expect(state.draft.cards).toHaveLength(2);
    expect(state.draft.cards[0]).toMatchObject({
      projectId: 'p1',
      x: 50,
      y: 60,
      rotate: 9,
      attachment: 'pin',
    });
    expect(state.draft.initialZoom).toBe(0.6);
    expect(commitVersionedSiteSettingsMock).not.toHaveBeenCalled();
  });

  it('menolak salah satu dari dua simpan bersamaan pada baseVersion yang sama (CAS atomik)', async () => {
    const [resA, resB] = await Promise.all([
      saveCanvasDraft(VALID_DOC, 0, 'site-1'),
      saveCanvasDraft(EMPTY_DOC, 0, 'site-1'),
    ]);

    const okCount = [resA, resB].filter((r) => r.ok).length;
    const conflictCount = [resA, resB].filter((r) => !r.ok && r.status === 409).length;
    expect(okCount).toBe(1);
    expect(conflictCount).toBe(1);
    expect(store.get(CANVAS_SETTING_KEYS.version)).toBe(1);
  });

  it('menyimpan draft dan menaikkan versi; versi basi ditolak 409', async () => {
    const first = await saveCanvasDraft(VALID_DOC, 0, 'site-1');
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.state.version).toBe(1);

    const stale = await saveCanvasDraft(VALID_DOC, 0, 'site-1');
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.status).toBe(409);
  });

  it('menolak dokumen tidak valid', async () => {
    const result = await saveCanvasDraft({ cards: 'bukan-array' }, 0, 'site-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it('publish menyalin draft ke published + menaikkan versi', async () => {
    const saved = await saveCanvasDraft(VALID_DOC, 0, 'site-1');
    expect(saved.ok).toBe(true);

    const result = await publishCanvas(1, 'site-1');
    expect(result.ok).toBe(true);

    const published = await getPublishedCanvasSafe('site-1');
    expect(published?.cards).toHaveLength(2);
    expect(store.get(CANVAS_SETTING_KEYS.version)).toBe(2);
  });

  it('publish menolak canvas kosong', async () => {
    await saveCanvasDraft(EMPTY_DOC, 0, 'site-1');
    const result = await publishCanvas(1, 'site-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it('reset ke published mengembalikan draft dari dokumen live', async () => {
    await saveCanvasDraft(VALID_DOC, 0, 'site-1');
    await publishCanvas(1, 'site-1');
    await saveCanvasDraft(EMPTY_DOC, 2, 'site-1');

    const result = await resetCanvas('published', 3, 'site-1');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.draft.cards).toHaveLength(2);
      expect(result.state.published?.cards).toHaveLength(2);
    }
  });

  it('getPublishedCanvasSafe mengembalikan null untuk data rusak', async () => {
    store.set(CANVAS_SETTING_KEYS.published, { cards: 'rusak' });
    expect(await getPublishedCanvasSafe('site-1')).toBeNull();
  });
});
