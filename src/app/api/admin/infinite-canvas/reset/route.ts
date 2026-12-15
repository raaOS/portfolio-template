import { NextRequest, NextResponse } from 'next/server';
import { SITE_ID } from '@/crud/shared/config';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { requireTemplateEditorAccess } from '@/lib/templates/previewAccess';
import { revalidateSiteContentPaths } from '@/lib/admin/siteRequestContext';
import { logAdminActivity } from '@/lib/services/auditLogger';
import {
  resetCanvas,
  type CanvasResetTarget,
} from '@/lib/services/infiniteCanvasLayoutService';

export const dynamic = 'force-dynamic';

const RESET_TARGETS: CanvasResetTarget[] = ['published', 'scaffold', 'legacy'];

export async function POST(request: NextRequest) {
  try {
    const actor = await validateSiteMutationRequest(request, SITE_ID);
    if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const accessDenied = await requireTemplateEditorAccess(SITE_ID, 'infinite-canvas');
    if (accessDenied) return accessDenied;

    let body: { target?: unknown; baseVersion?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
    }

    const target = body?.target;
    if (typeof target !== 'string' || !RESET_TARGETS.includes(target as CanvasResetTarget)) {
      return NextResponse.json({ error: 'Target reset tidak valid.' }, { status: 400 });
    }

    const baseVersion = body?.baseVersion;
    if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 0) {
      return NextResponse.json({ error: 'baseVersion tidak valid.' }, { status: 400 });
    }

    const result = await resetCanvas(target as CanvasResetTarget, baseVersion, SITE_ID);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, issues: result.issues },
        { status: result.status }
      );
    }

    await logAdminActivity(request, `Infinite Canvas reset (${target})`).catch((error) => {
      console.error('[Audit] Failed to log canvas reset:', error);
    });

    if (target === 'published') {
      await revalidateSiteContentPaths(SITE_ID, ['/', '/preview/infinite-canvas']);
    }

    return NextResponse.json({ state: result.state });
  } catch (error) {
    console.error('[API/InfiniteCanvas/Reset] error:', error);
    return NextResponse.json({ error: 'Gagal mereset canvas.' }, { status: 500 });
  }
}
