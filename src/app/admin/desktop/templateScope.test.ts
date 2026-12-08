import { describe, expect, it } from 'vitest';
import type { AdminApp, AdminZone, TemplateScope } from './types';
import { filterZonesByTemplate, getTemplateScopeLabel } from './templateScope';

function makeApp(id: string, templateScope?: TemplateScope[], ownerVisible?: boolean): AdminApp {
  return {
    id,
    label: id,
    icon: (() => null) as unknown as AdminApp['icon'],
    iconColor: '',
    iconBg: '',
    defaultWidth: 800,
    defaultHeight: 600,
    ...(templateScope ? { templateScope } : {}),
    ...(ownerVisible ? { ownerVisible } : {}),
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

  it('owner mode: app ownerVisible tetap tampil walau template aktif lain', () => {
    const zones = makeZones().map((zone) => ({
      ...zone,
      apps: [...zone.apps, makeApp('magazine', ['leafthrough'], true)],
    }));

    const owner = filterZonesByTemplate(zones, 'os-desktop', true);
    expect(owner[0].apps.map((a) => a.id)).toContain('magazine');

    const client = filterZonesByTemplate(zones, 'os-desktop', false);
    expect(client[0].apps.map((a) => a.id)).not.toContain('magazine');
  });

  it('owner mode tidak menggandakan app saat template aktifnya cocok', () => {
    const zones = makeZones().map((zone) => ({
      ...zone,
      apps: [...zone.apps, makeApp('magazine', ['leafthrough'], true)],
    }));
    const result = filterZonesByTemplate(zones, 'leafthrough', true);
    expect(result[0].apps.filter((a) => a.id === 'magazine')).toHaveLength(1);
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
});

describe('getTemplateScopeLabel', () => {
  it('undefined / lengkap = Semua template', () => {
    expect(getTemplateScopeLabel(undefined)).toBe('Semua template');
    expect(getTemplateScopeLabel([])).toBe('Semua template');
    expect(
      getTemplateScopeLabel([
        'os-desktop',
        'infinite-canvas',
        'spatial-gallery',
        'leafthrough',
      ])
    ).toBe('Semua template');
  });

  it('tiga template = bukan semua lagi sejak LeafThrough ada', () => {
    expect(
      getTemplateScopeLabel(['os-desktop', 'infinite-canvas', 'spatial-gallery'])
    ).toBe('macOS + Canvas + Spatial saja');
  });

  it('label singkat per kombinasi', () => {
    expect(getTemplateScopeLabel(['os-desktop'])).toBe('macOS saja');
    expect(getTemplateScopeLabel(['infinite-canvas'])).toBe('Canvas saja');
    expect(getTemplateScopeLabel(['spatial-gallery'])).toBe('Spatial saja');
    expect(getTemplateScopeLabel(['leafthrough'])).toBe('Majalah saja');
    expect(getTemplateScopeLabel(['os-desktop', 'spatial-gallery'])).toBe('macOS + Spatial saja');
  });
});
