import { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { validateAdminRequest } from '@/lib/auth';
import { eventPageService } from '@/lib/services/eventPageService';
import {
  badRequest,
  created,
  notFound,
  serverError,
  success,
  unauthorized,
} from '@/lib/api-response';
import type { EventPageInput } from '@/types/event-page';

const EVENT_PAGE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

const eventPageSectionSchema = z.object({
  id: z.string().trim().min(1).max(128),
  title: z.string().trim().max(200),
  body: z.string().max(10000),
  imageFileIds: z.array(z.string().max(128)).max(100),
});

const eventPageInputSchema = z.object({
  id: z.string().trim().max(128).optional(),
  folderId: z.string().trim().min(1, 'Folder is required').max(128),
  title: z.string().trim().min(1, 'Title is required').max(200),
  subtitle: z.string().max(300).optional(),
  role: z.string().max(200).optional(),
  description: z.string().trim().min(1, 'Description is required').max(10000),
  status: z.enum(['draft', 'published']).default('draft'),
  coverFileId: z.string().max(128).optional(),
  headerColor: z.string().max(32).optional(),
  galleryFileIds: z.array(z.string().max(128)).max(200).default([]),
  sections: z.array(eventPageSectionSchema).max(50).default([]),
});

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const includeAll = searchParams.get('all') === 'true';
    const folderId = searchParams.get('folderId');

    if (includeAll) {
      if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
        return unauthorized();
      }

      const pages = await eventPageService.getAllPages();
      return success({ pages });
    }

    if (!folderId) {
      return badRequest('folderId is required');
    }

    const isAdminPreview =
      searchParams.get('preview') === 'true' &&
      (await validateAdminRequest(request, { checkCsrf: false }));
    const page = await eventPageService.getResolvedPageByFolderId(folderId, isAdminPreview);

    return success({ page });
  } catch (error) {
    console.error('[API /event-pages GET] Error:', error);
    return serverError('Failed to load event page');
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await validateAdminRequest(request))) {
      return unauthorized('Invalid or missing CSRF token');
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return badRequest('Invalid JSON body');
    }

    const parsed = eventPageInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || 'Invalid event page payload');
    }

    const { page, isNew } = await eventPageService.upsertPage(parsed.data as EventPageInput);

    revalidatePath('/', 'layout');
    return isNew
      ? created(page, 'Event page created successfully')
      : success(page, 'Event page updated successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message === 'Title is required' ||
      message === 'Folder is required' ||
      message === 'Description is required' ||
      message.includes('already has')
    ) {
      return badRequest(message);
    }

    console.error('[API /event-pages POST] Error:', error);
    return serverError('Failed to save event page');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!(await validateAdminRequest(request))) {
      return unauthorized('Invalid or missing CSRF token');
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return badRequest('ID is required');
    if (!EVENT_PAGE_ID_REGEX.test(id)) return badRequest('Invalid ID format');

    await eventPageService.deletePage(id);
    revalidatePath('/', 'layout');
    return success(null, 'Event page deleted successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message === 'Event page not found') return notFound(message);

    console.error('[API /event-pages DELETE] Error:', error);
    return serverError('Failed to delete event page');
  }
}
