import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { queryD1Mock, getD1ValueMock, setD1ValueMock, deleteD1ValueMock, compareAndSetD1ValueMock } =
  vi.hoisted(() => ({
    queryD1Mock: vi.fn(),
    getD1ValueMock: vi.fn(),
    setD1ValueMock: vi.fn(),
    deleteD1ValueMock: vi.fn(),
    compareAndSetD1ValueMock: vi.fn(),
  }));

vi.mock('../../../src/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
  getD1Value: getD1ValueMock,
  setD1Value: setD1ValueMock,
  deleteD1Value: deleteD1ValueMock,
  compareAndSetD1Value: compareAndSetD1ValueMock,
}));

import { expandKnownVideoSidecars, extractR2KeyFromValue, type D1BackupFile } from '../backup-common';
import { parseArgs as parseRestoreArgs, validateTargetColumns } from '../restore-d1';
import { parseArgs as parseBackupArgs } from '../backup-d1';
import { audit } from '../audit-restore-integrity';
import { resetViralData } from '../reset-viral-data';

describe('backup-common helpers (T-033)', () => {
  it('extracts relative R2 prefixes and ignores bundled /assets/icons-library paths', () => {
    expect(extractR2KeyFromValue('/sites/s1/projects/video-posters/a.jpg?v=2')).toBe(
      'sites/s1/projects/video-posters/a.jpg'
    );
    expect(extractR2KeyFromValue('orders/ord-1/proof.jpg')).toBe('orders/ord-1/proof.jpg');
    expect(extractR2KeyFromValue('/r2/orders/ord-1/proof.jpg')).toBe('orders/ord-1/proof.jpg');
    expect(extractR2KeyFromValue('temp/preview.png')).toBe('temp/preview.png');
    expect(extractR2KeyFromValue('assets/media/legacy.webp')).toBe('assets/media/legacy.webp');
    expect(extractR2KeyFromValue('/assets/icons-library/notes.webp')).toBeNull();
    expect(extractR2KeyFromValue('/assets/projects/demo.jpg')).toBeNull();
  });

  it('expands video-posters/ and video-previews/ and skips preview clips', () => {
    expect(expandKnownVideoSidecars('sites/s1/projects/videos/123-demo.mp4')).toEqual(
      expect.arrayContaining([
        'sites/s1/projects/videos/123-demo.mp4',
        'sites/s1/projects/video-previews/123-demo.mp4',
        'sites/s1/projects/video-posters/123-demo.jpg',
        'sites/s1/projects/video-posters/123-demo.webp',
      ])
    );
    expect(expandKnownVideoSidecars('sites/s1/projects/video-previews/123-demo.mp4')).toEqual([
      'sites/s1/projects/video-previews/123-demo.mp4',
    ]);
  });
});

describe('restore-d1 & backup-d1 CLI options and safety (T-031, T-073)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('disables CLOUDFLARE_D1_RESTORE_DATABASE_ID fallback when --client is passed', () => {
    vi.stubEnv('CLOUDFLARE_D1_RESTORE_DATABASE_ID', 'owner-restore-db');

    const clientOpts = parseRestoreArgs(['--client', '01_klien', '--backup', 'b.json']);
    expect(clientOpts.clientFolder).toBe('01_klien');
    expect(clientOpts.targetDatabaseId).toBeUndefined();

    const explicitOpts = parseRestoreArgs([
      '--client',
      '01_klien',
      '--backup',
      'b.json',
      '--target-database-id',
      'client-staging-db',
    ]);
    expect(explicitOpts.targetDatabaseId).toBe('client-staging-db');

    const ownerOpts = parseRestoreArgs(['--backup', 'b.json']);
    expect(ownerOpts.targetDatabaseId).toBe('owner-restore-db');
  });

  it('parses --client in backup-d1', () => {
    const opts = parseBackupArgs(['--client', '01_klien', '--dry-run']);
    expect(opts.clientFolder).toBe('01_klien');
    expect(opts.dryRun).toBe(true);
  });

  it('rejects before DELETE if target table is missing a column required by backup', async () => {
    const backup: D1BackupFile = {
      kind: 'portfolio-os-d1-backup',
      version: 1,
      generatedAt: '2026-12-16T00:00:00.000Z',
      manifest: {
        source: 'cloudflare-d1',
        tables: [{ name: 'projects', columns: ['id', 'site_id', 'metadata_json'], rowCount: 1 }],
        totalRows: 1,
        schemaHash: 'hash',
        notes: [],
      },
      tables: {
        projects: {
          columns: ['id', 'site_id', 'metadata_json'],
          rows: [{ id: 'p1', site_id: 's1', metadata_json: '{}' }],
        },
      },
    };

    const queryMock = vi.fn().mockResolvedValueOnce([{ name: 'id' }, { name: 'site_id' }]);

    await expect(
      validateTargetColumns('db-1', ['projects'], backup, undefined, queryMock)
    ).rejects.toThrow(/missing column\(s\).*metadata_json/i);
  });
});

describe('audit-restore-integrity (T-033)', () => {
  let tempDir = '';

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-restore-test-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('exempts order audit_logs from unknown_site_id and accepts single video sidecar without false warnings', async () => {
    const backupFile = path.join(tempDir, 'd1-backup.json');
    const r2ManifestFile = path.join(tempDir, 'r2-manifest.json');

    const backup: D1BackupFile = {
      kind: 'portfolio-os-d1-backup',
      version: 1,
      generatedAt: '2026-12-16T00:00:00.000Z',
      manifest: {
        source: 'cloudflare-d1',
        tables: [],
        totalRows: 0,
        schemaHash: 'hash',
        notes: [],
      },
      tables: {
        sites: { columns: ['id', 'slug'], rows: [{ id: 'owner-site', slug: 'owner' }] },
        audit_logs: {
          columns: ['id', 'site_id', 'action', 'entity_type'],
          rows: [{ id: 'a1', site_id: 'client-site-99', action: 'ORDER_ACTIVATED', entity_type: 'order' }],
        },
        projects: {
          columns: ['id', 'site_id', 'metadata_json'],
          rows: [
            {
              id: 'p1',
              site_id: 'owner-site',
              metadata_json: JSON.stringify({
                cover: '/r2/sites/owner-site/projects/videos/hero.mp4',
              }),
            },
          ],
        },
        media_assets: { columns: ['id', 'site_id', 'r2_key'], rows: [] },
        app_kv: { columns: ['key', 'value'], rows: [] },
        site_settings: { columns: ['site_id', 'setting_key', 'setting_value'], rows: [] },
      },
    };

    const r2Manifest = {
      kind: 'portfolio-os-r2-media-backup',
      objects: [
        { key: 'sites/owner-site/projects/videos/hero.mp4', size: 100 },
        { key: 'sites/owner-site/projects/video-posters/hero.jpg', size: 20 },
        { key: 'sites/owner-site/projects/video-previews/hero.mp4', size: 30 },
      ],
    };

    fs.writeFileSync(backupFile, JSON.stringify(backup), 'utf8');
    fs.writeFileSync(r2ManifestFile, JSON.stringify(r2Manifest), 'utf8');

    const { report } = await audit({
      backupFile,
      r2ManifestFile,
      liveR2: false,
      json: true,
      help: false,
    });

    expect(report.summary.errors).toBe(0);
    expect(report.summary.warnings).toBe(0);
    expect(report.issues).toEqual([]);
  });
});

describe('reset-viral-data (T-072)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resets relational projects.metadata_json and site-scoped comments/metrics without touching other sites', async () => {
    queryD1Mock
      .mockResolvedValueOnce([
        {
          id: 'p1',
          site_id: 'site-a',
          slug: 'demo',
          title: 'Demo',
          metadata_json: JSON.stringify({ likes: 42, shares: 9, initialCommentCount: 5, client: 'X' }),
        },
      ])
      .mockResolvedValueOnce([]);

    getD1ValueMock
      .mockResolvedValueOnce({ 'site-a': { demo: [{ id: 'c1' }] }, 'site-b': { other: [{ id: 'c2' }] } })
      .mockResolvedValueOnce({
        metrics: { 'site-a': { demo: { likes: 42, shares: 9 } }, 'site-b': { other: { likes: 3, shares: 1 } } },
      });

    compareAndSetD1ValueMock.mockResolvedValue(true);
    setD1ValueMock.mockResolvedValue(undefined);

    const res = await resetViralData('site-a');
    expect(res.updatedProjects).toBe(1);

    const updateCall = queryD1Mock.mock.calls[1];
    expect(String(updateCall[0])).toContain('UPDATE projects SET metadata_json = ?');
    const updatedMeta = JSON.parse(String(updateCall[1][0]));
    expect(updatedMeta).toEqual({
      likes: 0,
      shares: 0,
      initialCommentCount: 0,
      client: 'X',
    });

    expect(compareAndSetD1ValueMock).toHaveBeenCalledWith(
      'comments',
      expect.any(Object),
      { 'site-b': { other: [{ id: 'c2' }] } }
    );
    expect(compareAndSetD1ValueMock).toHaveBeenCalledWith(
      'metrics',
      expect.any(Object),
      { metrics: { 'site-b': { other: { likes: 3, shares: 1 } } } }
    );
    expect(setD1ValueMock).toHaveBeenCalledWith('lastUpdated', expect.any(String));
  });
});
