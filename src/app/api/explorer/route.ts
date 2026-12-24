import { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { validateAdminRequest } from '@/lib/auth';
import { explorerService } from '@/lib/services/explorerService';
import { eventPageService } from '@/lib/services/eventPageService';
import {
  badRequest,
  created,
  notFound,
  serverError,
  success,
  unauthorized,
} from '@/lib/api-response';
import type { ExplorerFolder, FileKind } from '@/types/explorer';

const EXPLORER_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

const createFolderSchema = z.object({
  type: z.literal('folder').default('folder'),
  name: z.string().trim().min(1, 'Folder name is required').max(200),
  parentId: z.string().max(128).nullable().optional().default(null),
});

const safeExplorerUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    (value) => /^(\/(?!\/)|https?:\/\/)/i.test(value),
    'URL file harus diawali /, http://, atau https://'
  );

const createFileSchema = z.object({
  type: z.literal('file'),
  name: z.string().trim().min(1).max(200),
  url: safeExplorerUrlSchema,
  fileType: z.string().trim().min(1).max(50),
  parentId: z.string().max(128).nullable().optional().default(null),
  previewUrl: safeExplorerUrlSchema.optional(),
  thumbnailUrl: safeExplorerUrlSchema.optional(),
  storageKey: z.string().max(512).optional(),
  previewKey: z.string().max(512).optional(),
  thumbnailKey: z.string().max(512).optional(),
  mimeType: z.string().max(120).optional(),
  originalName: z.string().max(255).optional(),
  size: z.number().nonnegative().optional(),
  metadata: z
    .object({
      width: z.number().optional(),
      height: z.number().optional(),
      duration: z.number().optional(),
      extension: z.string(),
      actualExtension: z.string().optional(),
      ownedBy: z.enum(['explorer', 'external']).optional(),
    })
    .optional(),
});

const patchExplorerSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('rename'),
    id: z.string().trim().min(1, 'ID is required').max(128),
    name: z.string().trim().min(1, 'Name is required').max(200),
  }),
  z.object({
    action: z.literal('move'),
    id: z.string().trim().min(1, 'ID is required').max(128),
    parentId: z.string().max(128).nullable().optional().default(null),
  }),
]);

export const dynamic = 'force-dynamic';

// Public OS Explorer lists one folder at a time. The full tree is admin-only.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let parentId = searchParams.get('parentId');
    const includeAll = searchParams.get('all') === 'true';

    if (includeAll) {
      if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
        return unauthorized();
      }
      const nodes = await explorerService.getAllNodes();
      return success({ nodes, path: [] });
    }

    if (!parentId || parentId === 'root' || parentId === 'undefined') {
      parentId = null;
    }

    const nodes = await explorerService.getNodes(parentId);
    let path: ExplorerFolder[] = [];

    if (searchParams.get('path') === 'true' && parentId) {
      path = await explorerService.getPath(parentId);
    }

    return success({ nodes, path });
  } catch (error) {
    console.error('[API /explorer GET] Error:', error);
    return serverError('Failed to load explorer nodes');
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await validateAdminRequest(request))) {
      return unauthorized();
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return badRequest('Invalid JSON body');
    }

    const type = (body as Record<string, unknown>).type ?? 'folder';

    if (type === 'folder') {
      const parsed = createFolderSchema.safeParse(body);
      if (!parsed.success) {
        const rawName = (body as Record<string, unknown>).name;
        const msg =
          typeof rawName !== 'string' || !rawName.trim()
            ? 'Folder name is required'
            : parsed.error.issues[0]?.message || 'Invalid folder payload';
        return badRequest(msg);
      }
      const folder = await explorerService.createFolder(parsed.data.name, parsed.data.parentId);
      revalidatePath('/', 'layout');
      return created(folder, 'Folder created successfully');
    }

    if (type === 'file') {
      const parsed = createFileSchema.safeParse(body);
      if (!parsed.success) {
        return badRequest('Missing required file information (name, url, or fileType)');
      }

      const file = await explorerService.createFile({
        ...parsed.data,
        fileType: parsed.data.fileType as FileKind,
      });
      revalidatePath('/', 'layout');
      return created(file, 'File uploaded and registered successfully');
    }

    return badRequest('Invalid node type');
  } catch (error) {
    console.error('[API /explorer POST] Error:', error);
    return serverError('Failed to create node');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!(await validateAdminRequest(request))) {
      return unauthorized();
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return badRequest('Invalid JSON body');
    }

    const rawId = (body as Record<string, unknown>).id;
    if (!rawId || typeof rawId !== 'string') {
      return badRequest('ID is required');
    }

    const rawAction = (body as Record<string, unknown>).action;
    if (rawAction !== 'rename' && rawAction !== 'move') {
      return badRequest('Invalid action');
    }

    const parsed = patchExplorerSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || 'Invalid patch payload');
    }

    if (parsed.data.action === 'rename') {
      const node = await explorerService.renameNode(parsed.data.id, parsed.data.name);
      revalidatePath('/', 'layout');
      return success(node, 'Node renamed successfully');
    }

    const node = await explorerService.moveNode(parsed.data.id, parsed.data.parentId);
    revalidatePath('/', 'layout');
    return success(node, 'Node moved successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message === 'Node not found') return notFound(message);
    if (
      message === 'Target folder not found' ||
      message.includes('Cannot move') ||
      message.includes('changed while update')
    ) {
      return badRequest(message);
    }
    console.error('[API /explorer PATCH] Error:', error);
    return serverError('Failed to update node');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!(await validateAdminRequest(request))) {
      return unauthorized();
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return badRequest('ID is required');
    }
    if (!EXPLORER_ID_REGEX.test(id)) {
      return badRequest('Invalid ID format');
    }

    const result = await explorerService.deleteNode(id);

    // Prune event page references in a best-effort fashion.
    // If this fails (e.g. CAS contention), explorer delete still succeeds
    // and orphaned references are safely handled by resolveAssets' missingFileIds.
    let eventPageCleanup: { deletedPageIds: string[]; updatedPageIds: string[] } = {
      deletedPageIds: [],
      updatedPageIds: [],
    };
    try {
      eventPageCleanup = await eventPageService.pruneDeletedExplorerReferences(result.deletedIds);
    } catch (pruneError) {
      console.warn(
        '[API /explorer DELETE] Event page prune failed (orphans will self-heal):',
        pruneError
      );
    }

    revalidatePath('/', 'layout');
    return success({ ...result, eventPageCleanup }, 'Node deleted successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message === 'Node not found') return notFound(message);
    console.error('[API /explorer DELETE] Error:', error);
    return serverError('Failed to delete node');
  }
}
