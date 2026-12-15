import { NextRequest, NextResponse } from 'next/server';
import { SITE_ID } from '@/crud/shared/config';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { requireTemplateEditorAccess } from '@/lib/templates/previewAccess';
import { logAdminActivity } from '@/lib/services/auditLogger';
import {
  MAGAZINE_MAX_JSON_BYTES,
  type MagazineDoc,
} from '@/types/magazine';
import { getMagazineState, saveMagazineDraft } from '@/lib/services/magazineLayoutService';

export const dynamic = 'force-dynamic';

function stateResponse(state: { draft: MagazineDoc; published: MagazineDoc | null; version: number }) {
  return NextResponse.json({
    success: true,
    draft: state.draft,
    published: state.published,
    version: state.version,
  });
}

/** GET /api/admin/leafthrough — draft + published + versi (scaffold bila kosong). */
export async function GET(request: NextRequest) {
  try {
    const actor = await validateSiteMutationRequest(request, SITE_ID);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const accessDenied = await requireTemplateEditorAccess(SITE_ID, 'leafthrough');
    if (accessDenied) return accessDenied;

    const state = await getMagazineState();
    return stateResponse(state);
  } catch (error) {
    console.error('GET /api/admin/leafthrough error:', error);
    return NextResponse.json({ error: 'Gagal memuat dokumen majalah' }, { status: 500 });
  }
}

/**
 * PUT /api/admin/leafthrough — simpan draft.
 * Body: `{ doc: MagazineDoc, baseVersion: number }`.
 * Draft boleh ganjil; publish yang menolak.
 */
export async function PUT(request: NextRequest) {
  try {
    const actor = await validateSiteMutationRequest(request, SITE_ID);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const accessDenied = await requireTemplateEditorAccess(SITE_ID, 'leafthrough');
    if (accessDenied) return accessDenied;

    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAGAZINE_MAX_JSON_BYTES) {
      return NextResponse.json(
        { error: `Dokumen terlalu besar (maks ${Math.round(MAGAZINE_MAX_JSON_BYTES / 1024)} KB).` },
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
    if (
      typeof baseVersion !== 'number' ||
      !Number.isInteger(baseVersion) ||
      baseVersion < 0
    ) {
      return NextResponse.json({ error: 'baseVersion wajib angka bulat.' }, { status: 400 });
    }

    const result = await saveMagazineDraft(body?.doc, baseVersion);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, issues: result.issues, warnings: result.warnings },
        { status: result.status }
      );
    }

    await logAdminActivity(request, 'Magazine draft saved').catch((error) => {
      console.error('[Audit] Gagal mencatat simpan draft majalah:', error);
    });

    return stateResponse(result.state);
  } catch (error) {
    console.error('PUT /api/admin/leafthrough error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan draft majalah' }, { status: 500 });
  }
}
