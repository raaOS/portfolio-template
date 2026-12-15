import { NextRequest, NextResponse } from 'next/server';
import { SITE_ID } from '@/crud/shared/config';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { requireTemplateEditorAccess } from '@/lib/templates/previewAccess';
import { revalidateSiteContentPaths } from '@/lib/admin/siteRequestContext';
import { logAdminActivity } from '@/lib/services/auditLogger';
import { resetMagazine, type MagazineResetTarget } from '@/lib/services/magazineLayoutService';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/leafthrough/reset — reset draft.
 * Body: `{ target: 'published' | 'scaffold', baseVersion: number }`.
 * Published tidak pernah ditimpa oleh reset.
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
    const target = body?.target as MagazineResetTarget | undefined;
    if (target !== 'published' && target !== 'scaffold') {
      return NextResponse.json(
        { error: 'target harus "published" atau "scaffold".' },
        { status: 400 }
      );
    }

    const baseVersion = body?.baseVersion;
    if (
      typeof baseVersion !== 'number' ||
      !Number.isInteger(baseVersion) ||
      baseVersion < 0
    ) {
      return NextResponse.json({ error: 'baseVersion wajib angka bulat.' }, { status: 400 });
    }

    const result = await resetMagazine(target, baseVersion);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    if (target === 'published') {
      await revalidateSiteContentPaths(SITE_ID, ['/', '/preview/leafthrough']);
    }
    await logAdminActivity(request, 'Magazine draft reset', { target }).catch((error) => {
      console.error('[Audit] Gagal mencatat reset majalah:', error);
    });

    return NextResponse.json({
      success: true,
      draft: result.state.draft,
      published: result.state.published,
      version: result.state.version,
    });
  } catch (error) {
    console.error('POST /api/admin/leafthrough/reset error:', error);
    return NextResponse.json({ error: 'Gagal mereset draft majalah' }, { status: 500 });
  }
}
