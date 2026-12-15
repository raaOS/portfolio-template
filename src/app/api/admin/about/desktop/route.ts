import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { aboutService } from '@/lib/services/aboutService';
import { invalidateAboutCache } from '@/lib/about';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import type { DesktopPreferences } from '@/types/about';
import {
  assertKnownSite,
  revalidateSiteContentPaths,
  resolveRequestSiteId,
  SiteContextError,
} from '@/lib/admin/siteRequestContext';

const desktopPreferencesSchema = z
  .object({
    visibleProjectIds: z.array(z.string().max(128)).max(500).optional(),
    maxIcons: z.number().int().min(0).max(500).optional(),
    layout: z.enum(['grid', 'scattered']).optional(),
    iconPositions: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

const desktopPayloadSchema = z.object({
  desktopPreferences: desktopPreferencesSchema,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const siteId = await resolveRequestSiteId(request, body);
    const isAuthenticated = await validateSiteMutationRequest(request, siteId);
    if (!isAuthenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await assertKnownSite(siteId);

    const rawPrefs = (body as Record<string, unknown>).desktopPreferences;
    if (!rawPrefs || typeof rawPrefs !== 'object' || Array.isArray(rawPrefs)) {
      return NextResponse.json({ error: 'desktopPreferences is required' }, { status: 400 });
    }

    const parsed = desktopPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid desktopPreferences payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await aboutService.updateAboutData(
      {
        desktopPreferences: parsed.data.desktopPreferences as unknown as DesktopPreferences,
      },
      siteId
    );

    invalidateAboutCache();
    await revalidateSiteContentPaths(siteId, ['/', '/about']);

    return NextResponse.json({
      success: true,
      message: 'Desktop preferences saved',
    });
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error saving desktop preferences:', error);
    return NextResponse.json({ error: 'Failed to save desktop preferences' }, { status: 500 });
  }
}
