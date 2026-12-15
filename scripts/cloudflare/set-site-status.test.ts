import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSetSiteStatusArgs, resolveClientConfigPath } from './set-site-status';

describe('parseSetSiteStatusArgs (T-067)', () => {
  it('memparse argumen --client, --status, --storage-mb, dan --apply', () => {
    const parsed = parseSetSiteStatusArgs([
      '--client',
      '01_gladi-2026-10-24',
      '--status',
      'suspended',
      '--storage-mb',
      '10000',
      '--apply',
    ]);

    expect(parsed).toEqual({
      ok: true,
      value: {
        client: '01_gladi-2026-10-24',
        status: 'suspended',
        storageMb: 10000,
        apply: true,
        help: false,
      },
    });
  });

  it('mengembalikan apply=false secara default (dry-run)', () => {
    const parsed = parseSetSiteStatusArgs(['--client', 'klien-1', '--status', 'active']);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.apply).toBe(false);
    }
  });

  it('menolak jika --client tidak diberikan', () => {
    const parsed = parseSetSiteStatusArgs(['--status', 'suspended']);
    expect(parsed.ok).toBe(false);
  });

  it('menolak nilai --status selain active|suspended', () => {
    const parsed = parseSetSiteStatusArgs(['--client', 'klien-1', '--status', 'deleted']);
    expect(parsed.ok).toBe(false);
  });

  it('menolak nilai --storage-mb nol, negatif, atau bukan angka', () => {
    expect(parseSetSiteStatusArgs(['--client', 'klien-1', '--storage-mb', '0']).ok).toBe(false);
    expect(parseSetSiteStatusArgs(['--client', 'klien-1', '--storage-mb', '-500']).ok).toBe(false);
    expect(parseSetSiteStatusArgs(['--client', 'klien-1', '--storage-mb', 'abc']).ok).toBe(false);
  });

  it('menolak argumen tidak dikenal', () => {
    expect(parseSetSiteStatusArgs(['--client', 'klien-1', '--unknown']).ok).toBe(false);
  });
});

describe('resolveClientConfigPath (T-067)', () => {
  const archiveDir = path.resolve('/tmp/arsip-klien');

  it('mengembalikan path config.env yang aman di dalam arsip-klien', () => {
    const res = resolveClientConfigPath(archiveDir, '01_klien-a');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.folder).toBe('01_klien-a');
      expect(res.configPath).toBe(path.join(archiveDir, '01_klien-a', 'config.env'));
    }
  });

  it('menolak path traversal dan pemisah direktori', () => {
    expect(resolveClientConfigPath(archiveDir, '../rahasia').ok).toBe(false);
    expect(resolveClientConfigPath(archiveDir, 'a/b').ok).toBe(false);
    expect(resolveClientConfigPath(archiveDir, 'a\\b').ok).toBe(false);
    expect(resolveClientConfigPath(archiveDir, '..').ok).toBe(false);
    expect(resolveClientConfigPath(archiveDir, '').ok).toBe(false);
  });
});
