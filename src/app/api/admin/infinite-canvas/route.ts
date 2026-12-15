import { NextRequest, NextResponse } from 'next/server';
import { SITE_ID } from '@/crud/shared/config';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { requireTemplateEditorAccess } from '@/lib/templates/previewAccess';
import { logAdminActivity } from '@/lib/services/auditLogger';
import {
  getCanvasState,
  saveCanvasDraft,
} from '@/lib/services/infiniteCanvasLayoutService';
import { CANVAS_DOC_MAX_JSON_BYTES } from '@/lib/infinite-canvas/types';

export const dynamic = 'force-dynamic';

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

export async function GET(request: NextRequest) {
  try {
    const actor = await validateSiteMutationRequest(request, SITE_ID);
    if (!actor) return unauthorized();
    const accessDenied = await requireTemplateEditorAccess(SITE_ID, 'infinite-canvas');
    if (accessDenied) return accessDenied;

    const state = await getCanvasState(SITE_ID);
    return NextResponse.json({ state });
  } catch (error) {
    console.error('[API/InfiniteCanvas] GET error:', error);
    return NextResponse.json({ error: 'Gagal memuat dokumen canvas.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await validateSiteMutationRequest(request, SITE_ID);
    if (!actor) return unauthorized();
    const accessDenied = await requireTemplateEditorAccess(SITE_ID, 'infinite-canvas');
    if (accessDenied) return accessDenied;

    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > CANVAS_DOC_MAX_JSON_BYTES) {
      return NextResponse.json(
        { error: `Dokumen terlalu besar (maks ${Math.round(CANVAS_DOC_MAX_JSON_BYTES / 1024)} KB).` },
        { status: 413 }
      );
    }

    let body: { doc?: unknown; baseVersion?: unknown };
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
    }

    const baseVersion = body?.baseVersion;
    if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 0) {
      return NextResponse.json({ error: 'baseVersion tidak valid.' }, { status: 400 });
    }

    const result = await saveCanvasDraft(body?.doc, baseVersion, SITE_ID);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, issues: result.issues },
        { status: result.status }
      );
    }

    await logAdminActivity(request, 'Infinite Canvas draft saved').catch((error) => {
      console.error('[Audit] Failed to log canvas draft save:', error);
    });

    return NextResponse.json({ state: result.state });
  } catch (error) {
    console.error('[API/InfiniteCanvas] PUT error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan draft canvas.' }, { status: 500 });
  }
}
