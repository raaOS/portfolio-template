import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { projectSqlService } from '@/lib/services/project/projectSqlService';
import { resolveProjectSiteId } from '@/lib/admin/projectSiteContext';
import { revalidateSiteProjectPaths } from '@/lib/admin/siteRequestContext';

const bulkProjectSchema = z.object({
  action: z.enum(['delete', 'publish', 'draft', 'reorder'], {
    error: 'Invalid action',
  }),
  ids: z
    .array(z.string().min(1))
    .min(1, 'No project IDs provided')
    .max(200, 'Too many project IDs (max 200)'),
});

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const siteId = resolveProjectSiteId(
      request,
      typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : undefined
    );

    if (!(await validateSiteMutationRequest(request, siteId))) {
      return NextResponse.json({ error: 'Unauthorized or invalid CSRF token' }, { status: 401 });
    }

    const parsed = bulkProjectSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || 'Invalid bulk payload';
      const idsIssue = parsed.error.issues.find((i) => i.path[0] === 'ids');
      return NextResponse.json(
        { error: idsIssue ? 'No project IDs provided' : firstError },
        { status: 400 }
      );
    }

    const { action, ids } = parsed.data;
    let success = false;

    if (action === 'delete') {
      success = await projectSqlService.bulkUpdateProjectsSql(siteId, { ids, delete: true });
    } else if (action === 'publish' || action === 'draft') {
      success = await projectSqlService.bulkUpdateProjectsSql(siteId, {
        ids,
        status: action === 'publish' ? 'published' : 'draft',
      });
    } else if (action === 'reorder') {
      success = await projectSqlService.bulkUpdateProjectsSql(siteId, { ids, reorder: true });
    }

    if (!success) {
      return NextResponse.json({ error: 'Failed to perform bulk update' }, { status: 500 });
    }

    await revalidateSiteProjectPaths(siteId);
    revalidatePath('/workspace');

    return NextResponse.json({ success: true, message: `Bulk ${action} successful` });
  } catch (error) {
    console.error('[BulkUpdate] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}
