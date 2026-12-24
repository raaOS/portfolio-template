import { NextRequest, NextResponse } from 'next/server';
import { loadHomepageData } from '@/lib/loaders';
import { queryD1 } from '@/lib/cloudflareD1';
import { filterProjectsForTemplate } from '@/lib/templates/projectVisibility';
import {
  assertKnownSite,
  resolveRequestSiteId,
  SiteContextError,
} from '@/lib/admin/siteRequestContext';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export async function GET(request: NextRequest) {
  try {
    const siteId = await resolveRequestSiteId(request);
    await assertKnownSite(siteId);
    const data = await loadHomepageData(siteId);

    let activeTemplateKey = 'os-desktop';
    try {
      const rows = await queryD1<{ active_template_key: string | null }>(
        'SELECT active_template_key FROM sites WHERE id = ? LIMIT 1',
        [siteId]
      );
      activeTemplateKey = rows[0]?.active_template_key || 'os-desktop';
    } catch (err) {
      console.warn('[API/Homepage] Gagal membaca active_template_key (fallback os-desktop):', err);
    }

    const filteredData = {
      ...data,
      projects: filterProjectsForTemplate(data.projects || [], activeTemplateKey),
    };

    return NextResponse.json(filteredData, {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
      },
    });
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[API/Homepage] Failed to load homepage data:', error);
    return NextResponse.json({ error: 'Failed to load homepage data' }, { status: 500 });
  }
}
