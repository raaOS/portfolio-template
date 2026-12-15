import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { hardSkillConceptService } from '@/lib/services/hardSkillConceptService';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import {
  assertKnownSite,
  revalidateSiteContentPaths,
  resolveRequestSiteId,
  SiteContextError,
  stripSiteContext,
} from '@/lib/admin/siteRequestContext';

const CONCEPT_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

const updateConceptSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(2000).optional(),
  order: z.number().int().min(-1000).max(10000).optional(),
  isActive: z.boolean().optional(),
});

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!CONCEPT_ID_REGEX.test(id)) {
      return NextResponse.json({ error: 'Invalid concept id' }, { status: 400 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const siteId = await resolveRequestSiteId(request, body);
    if (!(await validateSiteMutationRequest(request, siteId))) {
      return NextResponse.json({ error: 'Unauthorized or invalid CSRF token' }, { status: 401 });
    }
    await assertKnownSite(siteId);

    const parsed = updateConceptSchema.safeParse(stripSiteContext(body));
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid concept payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await hardSkillConceptService.updateConcept(
      id,
      parsed.data,
      siteId
    );

    if (!updated) {
      return NextResponse.json({ error: 'Concept not found' }, { status: 404 });
    }

    await revalidateSiteContentPaths(siteId, ['/', '/about']);

    return NextResponse.json({ success: true, concept: updated });
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error updating hard skill concept:', error);
    return NextResponse.json({ error: 'Failed to update concept' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!CONCEPT_ID_REGEX.test(id)) {
      return NextResponse.json({ error: 'Invalid concept id' }, { status: 400 });
    }
    const siteId = await resolveRequestSiteId(request);
    if (!(await validateSiteMutationRequest(request, siteId))) {
      return NextResponse.json({ error: 'Unauthorized or invalid CSRF token' }, { status: 401 });
    }
    await assertKnownSite(siteId);

    const success = await hardSkillConceptService.deleteConcept(id, siteId);

    if (!success) {
      return NextResponse.json({ error: 'Concept not found' }, { status: 404 });
    }

    await revalidateSiteContentPaths(siteId, ['/', '/about']);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error deleting hard skill concept:', error);
    return NextResponse.json({ error: 'Failed to delete concept' }, { status: 500 });
  }
}
