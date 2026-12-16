import { describe, expect, it } from 'vitest';
import type { AdminApp, AdminZone, TemplateScope } from './types';
import {
  filterZonesByTemplate,
  isTemplateKey,
  isWorkspaceViewKey,
  OWNER_SYSTEM_VIEW,
  TEMPLATE_KEYS,
} from './templateScope';

function makeApp(id: string, templateScope?: TemplateScope[]): AdminApp {
  return {
    id,
    label: id,
    icon: (() => null) as unknown as AdminApp['icon'],
    iconColor: '',
    iconBg: '',
    defaultWidth: 800,
    defaultHeight: 600,
    ...(templateScope ? { templateScope } : {}),
  };
}

function makeZones(): AdminZone[] {
  const zone = {
    id: 'content',
    label: 'Konten & Berkas',
    description: '',
    icon: (() => null) as unknown as AdminZone['icon'],
    iconColor: '',
    iconBg: '',
    gradient: '',
    apps: [
      makeApp('projects'),
      makeApp('dock', ['os-desktop']),
      makeApp('feedback', ['os-desktop']),
      makeApp('appearance', ['os-desktop', 'spatial-gallery']),
    ],
  };
  return [zone];
}

describe('filterZonesByTemplate', () => {
  it('template tidak diketahui (null) = fail-open, semua app tetap tampil', () => {
    const zones = makeZones();
    const result = filterZonesByTemplate(zones, null);
    expect(result[0].apps.map((a) => a.id)).toEqual([
      'projects',
      'dock',
      'feedback',
      'appearance',
    ]);
  });

  it('template macOS: hanya app tanpa scope + scope macOS yang lolos', () => {
    const result = filterZonesByTemplate(makeZones(), 'os-desktop');
    expect(result[0].apps.map((a) => a.id)).toEqual([
      'projects',
      'dock',
      'feedback',
      'appearance',
    ]);
  });

  it('template canvas: app khas macOS + split appearance tersaring keluar', () => {
    const result = filterZonesByTemplate(makeZones(), 'infinite-canvas');
    expect(result[0].apps.map((a) => a.id)).toEqual(['projects']);
  });

  it('template spatial: app macOS-only (dock, feedback) tersaring, split appearance lolos', () => {
    const result = filterZonesByTemplate(makeZones(), 'spatial-gallery');
    expect(result[0].apps.map((a) => a.id)).toEqual(['projects', 'appearance']);
  });

  it('template leafthrough: app tanpa scope + Majalah lolos, app macOS tersaring', () => {
    const zones = makeZones().map((zone) => ({
      ...zone,
      apps: [...zone.apps, makeApp('magazine', ['leafthrough'])],
    }));
    const result = filterZonesByTemplate(zones, 'leafthrough');
    expect(result[0].apps.map((a) => a.id)).toEqual(['projects', 'magazine']);
  });

  it('satu template dalam satu waktu: app template lain tidak ikut tampil', () => {
    const zones = makeZones().map((zone) => ({
      ...zone,
      apps: [...zone.apps, makeApp('magazine', ['leafthrough'])],
    }));

    const result = filterZonesByTemplate(zones, 'os-desktop');
    expect(result[0].apps.map((a) => a.id)).not.toContain('magazine');
  });

  it('zona yang kehabisan app ikut hilang', () => {
    const zones = makeZones().map((z) => ({
      ...z,
      apps: z.apps.filter((a) => a.id === 'dock'),
    }));
    const result = filterZonesByTemplate(zones, 'infinite-canvas');
    expect(result).toEqual([]);
  });

  it('input tidak termutasi (filter murni)', () => {
    const zones = makeZones();
    filterZonesByTemplate(zones, 'infinite-canvas');
    expect(zones[0].apps.length).toBe(4);
  });

  it('mode owner-system hanya menampilkan zona Sistem Owner', () => {
    const zones: AdminZone[] = [
      ...makeZones(),
      {
        ...makeZones()[0],
        id: 'system',
        label: 'Sistem Owner',
        apps: [makeApp('analytics'), makeApp('harga')],
      },
    ];
    const result = filterZonesByTemplate(zones, OWNER_SYSTEM_VIEW);
    expect(result.map((z) => z.id)).toEqual(['system']);
    expect(result[0].apps.map((a) => a.id)).toEqual(['analytics', 'harga']);
  });

  it('separateOwnerSystem menyembunyikan zona system saat membuka CRUD template lain', () => {
    const zones: AdminZone[] = [
      ...makeZones(),
      {
        ...makeZones()[0],
        id: 'system',
        label: 'Sistem Owner',
        apps: [makeApp('analytics'), makeApp('harga')],
      },
    ];
    const ownerResult = filterZonesByTemplate(zones, 'infinite-canvas', {
      separateOwnerSystem: true,
    });
    expect(ownerResult.map((z) => z.id)).toEqual(['content']);

    const clientResult = filterZonesByTemplate(zones, 'infinite-canvas');
    expect(clientResult.map((z) => z.id)).toEqual(['content', 'system']);
  });
});

describe('isTemplateKey & isWorkspaceViewKey', () => {
  it('hanya menerima key template yang dikenal', () => {
    for (const key of TEMPLATE_KEYS) expect(isTemplateKey(key)).toBe(true);
    expect(isTemplateKey(OWNER_SYSTEM_VIEW)).toBe(false);
    expect(isTemplateKey('landing-bento')).toBe(false);
    expect(isTemplateKey(null)).toBe(false);
    expect(isTemplateKey('toString')).toBe(false);
  });

  it('isWorkspaceViewKey menerima semua template + owner-system', () => {
    for (const key of TEMPLATE_KEYS) expect(isWorkspaceViewKey(key)).toBe(true);
    expect(isWorkspaceViewKey(OWNER_SYSTEM_VIEW)).toBe(true);
    expect(isWorkspaceViewKey('unknown')).toBe(false);
  });
});
