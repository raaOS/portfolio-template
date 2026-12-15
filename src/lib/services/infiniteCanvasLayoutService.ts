import { commitVersionedSiteSettings, getSiteSetting } from '@/crud/shared/settings/site';
import { loadHomepageData } from '@/lib/loaders';
import { buildMigratedCanvasDoc, buildScaffoldCanvasDoc } from '@/lib/infinite-canvas/migrate';
import { safeParseCanvasDoc, checkCanvasPublishable } from '@/lib/infinite-canvas/schema';
import type { InfiniteCanvasDoc, InfiniteCanvasState } from '@/lib/infinite-canvas/types';

export const CANVAS_SETTING_KEYS = {
  draft: 'infinite-canvas.layout.draft',
  published: 'infinite-canvas.layout.published',
  version: 'infinite-canvas.layout.version',
} as const;

export const CANVAS_VERSION_CONFLICT_MESSAGE =
  'Dokumen sudah diubah di tab/sesi lain. Muat ulang lalu coba lagi.';

export type CanvasResetTarget = 'published' | 'scaffold' | 'legacy';

export type CanvasMutationResult =
  | { ok: true; state: InfiniteCanvasState; warnings?: string[] }
  | { ok: false; status: 400 | 404 | 409; error: string; issues?: string[] };

async function readVersion(siteId: string): Promise<number> {
  const stored = await getSiteSetting<number>(siteId, CANVAS_SETTING_KEYS.version);
  return typeof stored === 'number' && Number.isInteger(stored) && stored >= 0 ? stored : 0;
}

async function readDoc(
  siteId: string,
  key: string
): Promise<InfiniteCanvasDoc | null> {
  const raw = await getSiteSetting<unknown>(siteId, key);
  if (!raw) return null;
  const parsed = safeParseCanvasDoc(raw);
  return parsed.ok ? parsed.doc : null;
}

/**
 * State editor. Bila draft belum ada, dokumen dimigrasikan dari data lama
 * tanpa menulis apa pun (efek tulis hanya terjadi saat save/publish/reset).
 */
export async function getCanvasState(siteId = 'default-site'): Promise<InfiniteCanvasState> {
  const [draft, published, version] = await Promise.all([
    readDoc(siteId, CANVAS_SETTING_KEYS.draft),
    readDoc(siteId, CANVAS_SETTING_KEYS.published),
    readVersion(siteId),
  ]);

  if (draft) {
    return { draft, published, version, migrated: false };
  }

  const homepage = await loadHomepageData(siteId);
  const migratedDoc = buildMigratedCanvasDoc(homepage.projects, homepage.aboutData);

  return { draft: migratedDoc, published, version, migrated: true };
}

export async function saveCanvasDraft(
  input: unknown,
  baseVersion: number,
  siteId = 'default-site'
): Promise<CanvasMutationResult> {
  const parsed = safeParseCanvasDoc(input);
  if (!parsed.ok) {
    return { ok: false, status: 400, error: 'Dokumen canvas tidak valid.', issues: parsed.issues };
  }

  const currentVersion = await readVersion(siteId);
  if (baseVersion !== currentVersion) {
    return { ok: false, status: 409, error: CANVAS_VERSION_CONFLICT_MESSAGE };
  }

  const nextVersion = baseVersion + 1;
  const committed = await commitVersionedSiteSettings({
    siteId,
    versionKey: CANVAS_SETTING_KEYS.version,
    expectedVersion: baseVersion,
    nextVersion,
    entries: [{ key: CANVAS_SETTING_KEYS.draft, value: parsed.doc }],
  });
  if (!committed) {
    return { ok: false, status: 409, error: CANVAS_VERSION_CONFLICT_MESSAGE };
  }

  const published = await readDoc(siteId, CANVAS_SETTING_KEYS.published);

  return {
    ok: true,
    state: { draft: parsed.doc, published, version: nextVersion, migrated: false },
  };
}

export async function publishCanvas(
  baseVersion: number,
  siteId = 'default-site'
): Promise<CanvasMutationResult> {
  const currentVersion = await readVersion(siteId);
  if (baseVersion !== currentVersion) {
    return { ok: false, status: 409, error: CANVAS_VERSION_CONFLICT_MESSAGE };
  }

  const [state, homepage] = await Promise.all([
    getCanvasState(siteId),
    loadHomepageData(siteId),
  ]);

  const check = checkCanvasPublishable(state.draft, homepage.projects);
  if (!check.ok) {
    return { ok: false, status: 400, error: 'Canvas belum siap dipublish.', issues: check.issues };
  }

  const nextVersion = baseVersion + 1;
  const committed = await commitVersionedSiteSettings({
    siteId,
    versionKey: CANVAS_SETTING_KEYS.version,
    expectedVersion: baseVersion,
    nextVersion,
    entries: [
      { key: CANVAS_SETTING_KEYS.draft, value: state.draft },
      { key: CANVAS_SETTING_KEYS.published, value: state.draft },
    ],
  });
  if (!committed) {
    return { ok: false, status: 409, error: CANVAS_VERSION_CONFLICT_MESSAGE };
  }

  return {
    ok: true,
    state: { draft: state.draft, published: state.draft, version: nextVersion, migrated: false },
  };
}

export async function resetCanvas(
  target: CanvasResetTarget,
  baseVersion: number,
  siteId = 'default-site'
): Promise<CanvasMutationResult> {
  const currentVersion = await readVersion(siteId);
  if (baseVersion !== currentVersion) {
    return { ok: false, status: 409, error: CANVAS_VERSION_CONFLICT_MESSAGE };
  }

  let nextDraft: InfiniteCanvasDoc | null = null;

  if (target === 'published') {
    nextDraft = await readDoc(siteId, CANVAS_SETTING_KEYS.published);
    if (!nextDraft) {
      return { ok: false, status: 404, error: 'Belum ada canvas yang pernah dipublish.' };
    }
  } else {
    const homepage = await loadHomepageData(siteId);
    nextDraft =
      target === 'legacy'
        ? buildMigratedCanvasDoc(homepage.projects, homepage.aboutData)
        : buildScaffoldCanvasDoc(homepage.projects);
  }

  const nextVersion = baseVersion + 1;
  const committed = await commitVersionedSiteSettings({
    siteId,
    versionKey: CANVAS_SETTING_KEYS.version,
    expectedVersion: baseVersion,
    nextVersion,
    entries: [{ key: CANVAS_SETTING_KEYS.draft, value: nextDraft }],
  });
  if (!committed) {
    return { ok: false, status: 409, error: CANVAS_VERSION_CONFLICT_MESSAGE };
  }

  const published = await readDoc(siteId, CANVAS_SETTING_KEYS.published);

  return {
    ok: true,
    state: { draft: nextDraft, published, version: nextVersion, migrated: false },
  };
}

/** Dokumen published untuk renderer publik; null bila belum pernah publish. */
export async function getPublishedCanvasSafe(
  siteId = 'default-site'
): Promise<InfiniteCanvasDoc | null> {
  try {
    return await readDoc(siteId, CANVAS_SETTING_KEYS.published);
  } catch (error) {
    console.error('[InfiniteCanvas] Gagal membaca dokumen published:', error);
    return null;
  }
}
