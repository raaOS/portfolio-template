import { NextRequest, NextResponse } from 'next/server';
import { SITE_ID } from '@/crud/shared/config';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { requireTemplateEditorAccess } from '@/lib/templates/previewAccess';
import { revalidateSiteContentPaths } from '@/lib/admin/siteRequestContext';
import { logAdminActivity } from '@/lib/services/auditLogger';
import { publishMagazine } from '@/lib/services/magazineLayoutService';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/leafthrough/publish — salin draft ke published.
 * Body: `{ baseVersion: number }`. Draft wajib genap & lolos validasi.
 */
export async function POST(request: NextRequest) {
  try {
    const actor = await validateSiteMutationRequest(request, SITE_ID);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const accessDenied = await requireTemplateEditorAccess(SITE_ID, 'leafthrough');
    if (accessDenied) return accessDenied;

    const body = await request.json().catch(() => null);
    const baseVersion = body?.baseVersion;
    if (
      typeof baseVersion !== 'number' ||
      !Number.isInteger(baseVersion) ||
      baseVersion < 0
    ) {
      return NextResponse.json({ error: 'baseVersion wajib angka bulat.' }, { status: 400 });
    }

    const result = await publishMagazine(baseVersion);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, issues: result.issues, warnings: result.warnings },
        { status: result.status }
      );
    }

    await revalidateSiteContentPaths(SITE_ID, ['/', '/preview/leafthrough']);
    await logAdminActivity(request, 'Magazine published', {
      pages: result.state.published?.pages.length ?? 0,
    }).catch((error) => {
      console.error('[Audit] Gagal mencatat publish majalah:', error);
    });

    return NextResponse.json({
      success: true,
      draft: result.state.draft,
      published: result.state.published,
      version: result.state.version,
      warnings: result.warnings,
    });
  } catch (error) {
    console.error('POST /api/admin/leafthrough/publish error:', error);
    return NextResponse.json({ error: 'Gagal mempublish majalah' }, { status: 500 });
  }
}
