import { beforeEach, describe, expect, it, vi } from 'vitest';

type SqliteDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => { all: (...params: Array<string | number | null>) => unknown[] };
};

// @ts-expect-error node:sqlite built-in tersedia di Node runtime tetapi belum dideklarasikan di @types/node versi repo
const { DatabaseSync } = (await import('node:sqlite')) as { DatabaseSync: new (path: string) => SqliteDb };

let sqliteDb: SqliteDb;

vi.mock('@/crud/shared/db/connection', () => ({
  bootstrapD1Schema: vi.fn(async () => undefined),
  queryD1: vi.fn(async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
    const stmt = sqliteDb.prepare(sql);
    return stmt.all(...(params as Array<string | number | null>)) as T[];
  }),
}));

import { commitVersionedSiteSettings, getSiteSetting } from '../site';

describe('commitVersionedSiteSettings (SQLite atomic CAS)', () => {
  beforeEach(() => {
    sqliteDb = new DatabaseSync(':memory:');
    sqliteDb.exec(`
      CREATE TABLE site_settings (
        id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        setting_key TEXT NOT NULL,
        setting_value TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      ) STRICT;
      CREATE UNIQUE INDEX idx_site_settings_key ON site_settings(site_id, setting_key);
    `);
  });

  it('menyisipkan draft + versi secara atomik saat expectedVersion = 0 dan baris versi belum ada', async () => {
    const ok = await commitVersionedSiteSettings({
      siteId: 'site-1',
      versionKey: 'canvas.version',
      expectedVersion: 0,
      nextVersion: 1,
      entries: [{ key: 'canvas.draft', value: { cards: ['a'] } }],
    });

    expect(ok).toBe(true);
    expect(await getSiteSetting('site-1', 'canvas.version')).toBe(1);
    expect(await getSiteSetting('site-1', 'canvas.draft')).toEqual({ cards: ['a'] });
  });

  it('menolak commit saat expectedVersion basi dan tidak mengubah data tersimpan', async () => {
    await commitVersionedSiteSettings({
      siteId: 'site-1',
      versionKey: 'canvas.version',
      expectedVersion: 0,
      nextVersion: 1,
      entries: [{ key: 'canvas.draft', value: { cards: ['initial'] } }],
    });

    const stale = await commitVersionedSiteSettings({
      siteId: 'site-1',
      versionKey: 'canvas.version',
      expectedVersion: 0,
      nextVersion: 1,
      entries: [{ key: 'canvas.draft', value: { cards: ['stale-overwrite'] } }],
    });

    expect(stale).toBe(false);
    expect(await getSiteSetting('site-1', 'canvas.version')).toBe(1);
    expect(await getSiteSetting('site-1', 'canvas.draft')).toEqual({ cards: ['initial'] });
  });

  it('mengupdate beberapa entry + menaikkan versi saat expectedVersion cocok', async () => {
    await commitVersionedSiteSettings({
      siteId: 'site-1',
      versionKey: 'canvas.version',
      expectedVersion: 0,
      nextVersion: 1,
      entries: [{ key: 'canvas.draft', value: { cards: ['v1'] } }],
    });

    const publishedOk = await commitVersionedSiteSettings({
      siteId: 'site-1',
      versionKey: 'canvas.version',
      expectedVersion: 1,
      nextVersion: 2,
      entries: [
        { key: 'canvas.draft', value: { cards: ['v2'] } },
        { key: 'canvas.published', value: { cards: ['v2'] } },
      ],
    });

    expect(publishedOk).toBe(true);
    expect(await getSiteSetting('site-1', 'canvas.version')).toBe(2);
    expect(await getSiteSetting('site-1', 'canvas.published')).toEqual({ cards: ['v2'] });
  });
});
