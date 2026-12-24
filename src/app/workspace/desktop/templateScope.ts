/**
 * Filter cakupan template untuk Workspace.
 *
 * Setiap app registry boleh mendeklarasikan `templateScope` (daftar template
 * yang benar-benar menampilkan kontennya — hasil audit konten CRUD 2026-11-15).
 * Workspace menampilkan SATU template dalam satu waktu (v1.5.5):
 *   - klien: selalu template aktif situsnya (`sites.active_template_key`);
 *   - owner: template yang dipilih di pemilih konteks menubar
 *     (default = template aktif). Tidak ada label cakupan per ikon.
 *
 * FAIL-OPEN: bila template tidak diketahui (D1 sesaat, endpoint gagal),
 * SEMUA app tetap tampil — jangan pernah menyembunyikan CRUD karena error.
 *
 * @module
 */
import type { AdminZone, TemplateScope } from './types';

/** Key template yang dikenal — sinkron dengan `src/lib/templates/registry.ts`. */
export type ActiveTemplateKey = TemplateScope;

/** Mode tampilan khusus owner untuk mengelola zona Sistem Owner secara terpisah
    agar tidak menumpuk di sidebar CRUD masing-masing template. */
export const OWNER_SYSTEM_VIEW = 'owner-system' as const;
export type WorkspaceViewKey = ActiveTemplateKey | typeof OWNER_SYSTEM_VIEW;

/** Nama tampilan template untuk pemilih konteks Workspace. */
export const TEMPLATE_NAMES: Record<TemplateScope, string> = {
  'os-desktop': 'macOS Desktop',
  'infinite-canvas': 'Infinite Canvas',
  'spatial-gallery': 'Spatial Gallery',
  leafthrough: 'Majalah (LeafThrough)',
  'depth-scroll': 'Depth Scroll',
};

export const WORKSPACE_VIEW_NAMES: Record<WorkspaceViewKey, string> = {
  ...TEMPLATE_NAMES,
  [OWNER_SYSTEM_VIEW]: 'Sistem Owner',
};

export const TEMPLATE_KEYS = Object.keys(TEMPLATE_NAMES) as TemplateScope[];

export function isTemplateKey(value: unknown): value is TemplateScope {
  return typeof value === 'string' && (TEMPLATE_KEYS as string[]).includes(value);
}

export function isWorkspaceViewKey(value: unknown): value is WorkspaceViewKey {
  return value === OWNER_SYSTEM_VIEW || isTemplateKey(value);
}

/**
 * Saring zona + app untuk satu template atau mode `owner-system`.
 * App tanpa `templateScope` dianggap "semua template" (selalu lolos).
 * Zona yang kehabisan app ikut hilang (pola sama dengan filter ownerOnly).
 *
 * Saat `separateOwnerSystem: true` (deployment owner), zona `system` dipisah
 * ke pilihan `owner-system` di dropdown agar tidak muncul di sidebar template lain.
 */
export function filterZonesByTemplate(
  zones: AdminZone[],
  template: WorkspaceViewKey | null | undefined,
  options?: { separateOwnerSystem?: boolean }
): AdminZone[] {
  if (!template) return zones;

  if (template === OWNER_SYSTEM_VIEW) {
    return zones.filter((zone) => zone.id === 'system' && zone.apps.length > 0);
  }

  return zones
    .filter((zone) => !(options?.separateOwnerSystem && zone.id === 'system'))
    .map((zone) => ({
      ...zone,
      apps: zone.apps.filter((app) => !app.templateScope || app.templateScope.includes(template)),
    }))
    .filter((zone) => zone.apps.length > 0);
}
