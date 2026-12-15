import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';

const store = new Map<string, unknown>();
const queryD1Mock = vi.fn();

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'site-test',
}));

vi.mock('@/crud/shared/db/connection', () => ({
  queryD1: (...args: unknown[]) => queryD1Mock(...args),
}));

vi.mock('@/crud/shared/settings/site', () => ({
  getSiteSetting: vi.fn(async (_siteId: string, key: string) =>
    store.has(key) ? store.get(key) : null
  ),
  commitVersionedSiteSettings: vi.fn(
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
}));

import {
  getMagazineState,
  getPublishedMagazine,
  MAGAZINE_SETTING_KEYS,
  publishMagazine,
  resetMagazine,
  saveMagazineDraft,
} from '../magazineLayoutService';

describe('magazineLayoutService', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    queryD1Mock.mockResolvedValue([{ name: 'Studio Tes' }]);
  });

  it('GET pertama membuat scaffold 4 halaman; GET kedua tidak menimpa draft', async () => {
    const first = await getMagazineState();
    expect(first.draft.pages).toHaveLength(4);
    expect(first.published).toBeNull();
    expect(first.version).toBe(1);

    const edited = structuredClone(first.draft);
    edited.pages[0].blocks[0].content.text = 'Judul Custom';
    const saved = await saveMagazineDraft(edited, 1);
    expect(saved.ok).toBe(true);

    const second = await getMagazineState();
    expect(second.version).toBe(2);
    expect(second.draft.pages[0].blocks[0].content.text).toBe('Judul Custom');
  });

  it('PUT menolak konflik baseVersion (409) dan media site lain (400)', async () => {
    const initial = await getMagazineState();
    const conflict = await saveMagazineDraft(initial.draft, 99);
    expect(conflict).toMatchObject({ ok: false, status: 409 });

    const foreignDoc = structuredClone(initial.draft);
    foreignDoc.pages[1].blocks.push({
      id: 'img-foreign',
      type: 'image',
      x: 20,
      y: 20,
      w: 100,
      h: 100,
      z: 1,
      style: {},
      content: { mediaUrl: '/r2/sites/other-site/secret.png' },
    });
    const forbidden = await saveMagazineDraft(foreignDoc, initial.version);
    expect(forbidden).toMatchObject({ ok: false, status: 400 });

    const malformedDoc = structuredClone(initial.draft);
    malformedDoc.pages[1].blocks.push({
      id: 'img-malformed',
      type: 'image',
      x: 20,
      y: 20,
      w: 100,
      h: 100,
      z: 1,
      style: {},
      content: { mediaUrl: '/r2/sites/%/secret.png' },
    });
    const malformed = await saveMagazineDraft(malformedDoc, initial.version);
    expect(malformed).toMatchObject({ ok: false, status: 400 });
  });

  it('publish menyalin draft ke published, menolak halaman ganjil, dan membiarkan draft tetap independen', async () => {
    const initial = await getMagazineState();
    const oddDraft = structuredClone(initial.draft);
    oddDraft.pages = oddDraft.pages.slice(0, 3);
    await saveMagazineDraft(oddDraft, initial.version);

    const oddPublish = await publishMagazine(2);
    expect(oddPublish).toMatchObject({ ok: false, status: 400 });
    expect(await getPublishedMagazine()).toBeNull();

    const evenDraft = createScaffoldDoc({ siteName: 'Versi Rilis', year: 2026 });
    await saveMagazineDraft(evenDraft, 2);
    const published = await publishMagazine(3);
    expect(published.ok).toBe(true);
    if (!published.ok) return;

    expect(published.state.version).toBe(4);
    expect(published.state.published?.pages[0].blocks[1].content.text).toBe('Versi Rilis');
    expect(store.get(MAGAZINE_SETTING_KEYS.published)).toBeDefined();
  });

  it('reset ke published & scaffold memulihkan draft tanpa menimpa published', async () => {
    const initial = await getMagazineState();
    expect(await resetMagazine('published', initial.version)).toMatchObject({
      ok: false,
      status: 404,
    });

    await publishMagazine(initial.version);
    const edited = structuredClone(initial.draft);
    edited.pages[0].blocks[1].content.text = 'Draft Baru';
    await saveMagazineDraft(edited, 2);

    const resetPub = await resetMagazine('published', 3);
    expect(resetPub.ok).toBe(true);
    if (!resetPub.ok) return;
    expect(resetPub.state.draft.pages[0].blocks[1].content.text).toBe('Studio Tes');

    const resetScaf = await resetMagazine('scaffold', resetPub.state.version);
    expect(resetScaf.ok).toBe(true);
    if (!resetScaf.ok) return;
    expect(resetScaf.state.published?.pages[0].blocks[1].content.text).toBe('Studio Tes');
  });

  it('menjaga CAS atomik saat dua saveMagazineDraft dijalankan bersamaan pada baseVersion sama', async () => {
    const initial = await getMagazineState();
    const docA = createScaffoldDoc({ siteName: 'Tab A', year: 2026 });
    const docB = createScaffoldDoc({ siteName: 'Tab B', year: 2026 });

    const [resA, resB] = await Promise.all([
      saveMagazineDraft(docA, initial.version),
      saveMagazineDraft(docB, initial.version),
    ]);

    expect([resA, resB].filter((r) => r.ok)).toHaveLength(1);
    expect([resA, resB].filter((r) => !r.ok && r.status === 409)).toHaveLength(1);
    expect(store.get(MAGAZINE_SETTING_KEYS.version)).toBe(initial.version + 1);
  });
});
