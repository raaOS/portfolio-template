import { TEMPLATES } from './registry';

export const VALID_TEMPLATE_IDS = TEMPLATES.map((t) => t.id) as readonly string[];
export type TemplateId = (typeof TEMPLATES)[number]['id'];

/**
 * Menormalkan daftar template tampilan proyek.
 * Array kosong atau tidak ada nilai bermakna "tampil di semua template" (`undefined`).
 */
export function normalizeVisibleTemplates(input: unknown): string[] | undefined {
  if (!Array.isArray(input)) return undefined;

  const selected = new Set<string>();
  for (const item of input) {
    if (typeof item === 'string' && VALID_TEMPLATE_IDS.includes(item)) {
      selected.add(item);
    }
  }

  if (selected.size === 0) return undefined;

  // Pertahankan urutan kanonik registry agar hasil deterministik.
  const ordered = VALID_TEMPLATE_IDS.filter((id) => selected.has(id));
  return ordered.length > 0 ? ordered : undefined;
}

/**
 * Menentukan apakah proyek boleh tampil pada template tertentu.
 * Tanpa `visibleTemplates` (atau array kosong) berarti tampil di semua template.
 */
export function isProjectVisibleInTemplate(
  project: { visibleTemplates?: string[] },
  templateKey: string
): boolean {
  const allowed = project.visibleTemplates;
  if (!allowed || allowed.length === 0) return true;
  return allowed.includes(templateKey);
}

/**
 * Menyaring daftar proyek berdasarkan template aktif.
 */
export function filterProjectsForTemplate<T extends { visibleTemplates?: string[] }>(
  projects: T[],
  templateKey: string
): T[] {
  return projects.filter((project) => isProjectVisibleInTemplate(project, templateKey));
}
