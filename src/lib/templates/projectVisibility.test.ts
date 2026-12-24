import { describe, expect, it } from 'vitest';
import {
  VALID_TEMPLATE_IDS,
  filterProjectsForTemplate,
  isProjectVisibleInTemplate,
  normalizeVisibleTemplates,
} from './projectVisibility';

describe('projectVisibility', () => {
  it('menormalkan array kosong atau non-array menjadi undefined (tampil di semua template)', () => {
    expect(normalizeVisibleTemplates(undefined)).toBeUndefined();
    expect(normalizeVisibleTemplates(null)).toBeUndefined();
    expect(normalizeVisibleTemplates([])).toBeUndefined();
    expect(normalizeVisibleTemplates('os-desktop')).toBeUndefined();
    expect(normalizeVisibleTemplates({ a: 1 })).toBeUndefined();
  });

  it('menyaring key asing/racun, menduplikasi secara unik, dan mempertahankan urutan kanonik', () => {
    const cleaned = normalizeVisibleTemplates([
      'leafthrough',
      '__proto__',
      'os-desktop',
      'leafthrough',
      'template-palsu; DROP TABLE projects;',
      123,
      null,
    ]);
    expect(cleaned).toEqual(['os-desktop', 'leafthrough']);
  });

  it('menjadikan proyek tanpa visibleTemplates tampil di semua template', () => {
    for (const tpl of VALID_TEMPLATE_IDS) {
      expect(isProjectVisibleInTemplate({}, tpl)).toBe(true);
      expect(isProjectVisibleInTemplate({ visibleTemplates: [] }, tpl)).toBe(true);
    }
  });

  it('menyaring proyek sesuai template yang dipilih', () => {
    const projects = [
      { id: 'shared' },
      { id: 'only-os', visibleTemplates: ['os-desktop'] },
      { id: 'only-spatial-leaf', visibleTemplates: ['spatial-gallery', 'leafthrough'] },
    ];

    expect(filterProjectsForTemplate(projects, 'os-desktop').map((p) => p.id)).toEqual([
      'shared',
      'only-os',
    ]);
    expect(filterProjectsForTemplate(projects, 'spatial-gallery').map((p) => p.id)).toEqual([
      'shared',
      'only-spatial-leaf',
    ]);
    expect(filterProjectsForTemplate(projects, 'infinite-canvas').map((p) => p.id)).toEqual([
      'shared',
    ]);
  });
});
