import { NextResponse } from 'next/server';
import { queryD1 } from '@/crud/shared/db/connection';
import { isOwnerMode } from '@/lib/ownerMode';
import { isStorefrontDeployment } from '@/lib/storefront';
import { templateEntitlementsService } from '@/lib/services/templateEntitlementsService';

/**
 * Menentukan apakah halaman `/preview/<template>` boleh merender data `siteId`.
 * Di deployment storefront (`STOREFRONT=true`), semua demo template selalu boleh
 * dibuka. Di situs klien, hanya template aktif (`sites.active_template_key`)
 * atau template yang tercatat di `site_template_entitlements` yang diizinkan
 * agar klien tidak bisa memakai template berbayar lain secara gratis.
 */
export async function canRenderPreviewTemplate(
  siteId: string,
  templateSlug: string
): Promise<boolean> {
  if (isStorefrontDeployment()) return true;

  try {
    const rows = await queryD1<{ active_template_key: string | null }>(
      'SELECT active_template_key FROM sites WHERE id = ? LIMIT 1',
      [siteId]
    );
    const activeKey = rows[0]?.active_template_key;
    if (activeKey === templateSlug) return true;
  } catch (error) {
    console.warn('[previewAccess] Gagal membaca active_template_key:', error);
  }

  try {
    return await templateEntitlementsService.hasAccess(siteId, templateSlug);
  } catch (error) {
    console.warn('[previewAccess] Gagal membaca entitlement template:', error);
    return false;
  }
}

/**
 * Menentukan apakah admin situs boleh membuka editor template tertentu.
 * Owner mode selalu diizinkan (untuk menyiapkan demo sebelum aktif),
 * sedangkan deployment klien wajib memiliki template aktif atau entitlement.
 */
export async function canEditTemplate(
  siteId: string,
  templateSlug: string
): Promise<boolean> {
  if (isOwnerMode()) return true;
  return canRenderPreviewTemplate(siteId, templateSlug);
}

/**
 * Guard route API editor template (Canvas / Majalah).
 * Mengembalikan response 403 bila situs belum memiliki akses ke template.
 */
export async function requireTemplateEditorAccess(
  siteId: string,
  templateSlug: string
): Promise<NextResponse | null> {
  if (await canEditTemplate(siteId, templateSlug)) return null;
  return NextResponse.json(
    { error: 'Template tidak termasuk dalam akses situs ini.' },
    { status: 403 }
  );
}
