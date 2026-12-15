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

export async function GET(request?: NextRequest) {
  try {
    const siteId = await resolveRequestSiteId(
      request ?? new NextRequest('http://localhost/api/hard-skills/concepts')
    );
    const data = await hardSkillConceptService.getConcepts(false, false, siteId);
    const concepts = data.concepts
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0) || a.title.localeCompare(b.title));

    return NextResponse.json({
      concepts,
      lastUpdated: data.lastUpdated,
    });
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error loading hard skill concepts:', error);
    return NextResponse.json({ error: 'Failed to load hard skill concepts' }, { status: 500 });
  }
}

const createConceptSchema = z.object({
  title: z.string().trim().min(1, 'Title and description are required').max(200),
  description: z.string().trim().min(1, 'Title and description are required').max(2000),
  order: z.number().int().min(-1000).max(10000).optional(),
  isActive: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const siteId = await resolveRequestSiteId(request, body);
    if (!(await validateSiteMutationRequest(request, siteId))) {
      return NextResponse.json({ error: 'Unauthorized or invalid CSRF token' }, { status: 401 });
    }
    await assertKnownSite(siteId);

    const parsed = createConceptSchema.safeParse(stripSiteContext(body));
    if (!parsed.success) {
      const bodyObj = body as Record<string, unknown>;
      const missingRequired =
        typeof bodyObj.title !== 'string' ||
        !bodyObj.title.trim() ||
        typeof bodyObj.description !== 'string' ||
        !bodyObj.description.trim();
      const msg = missingRequired
        ? 'Title and description are required'
        : parsed.error.issues[0]?.message || 'Invalid concept payload';
      return NextResponse.json({ error: msg, details: parsed.error.flatten() }, { status: 400 });
    }

    const { title, description, order, isActive } = parsed.data;

    const newConcept = await hardSkillConceptService.createConcept(
      {
        title,
        description,
        order: order ?? 0,
        isActive: isActive ?? true,
      },
      siteId
    );

    await revalidateSiteContentPaths(siteId, ['/', '/about']);

    return NextResponse.json({ success: true, concept: newConcept });
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error creating hard skill concept:', error);
    return NextResponse.json({ error: 'Failed to create concept' }, { status: 500 });
  }
}
