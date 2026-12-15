/**
 * LeafThrough Magazine — Layout Service.
 *
 * Menyimpan dokumen majalah di `site_settings` (tanpa tabel baru):
 *
 * | Key                              | Isi                  |
 * |----------------------------------|----------------------|
 * | `leafthrough.layout.draft`       | `MagazineDoc` draft  |
 * | `leafthrough.layout.published`   | `MagazineDoc` live   |
 * | `leafthrough.layout.version`     | nomor versi (int)    |
 *
 * Draft tidak pernah menyentuh situs live. Publish menyalin draft ke
 * published setelah lolos `checkPublishable`. Mutasi memakai `baseVersion`
 * sebagai optimistic concurrency (dua tab tidak saling menimpa diam-diam).
 *
 * @module magazineLayoutService
 */
import { SITE_ID } from '@/crud/shared/config';
import { queryD1 } from '@/crud/shared/db/connection';
import { commitVersionedSiteSettings, getSiteSetting } from '@/crud/shared/settings/site';
import { checkPublishable } from '@/lib/magazine/schema';
import { safeParseMagazineDoc } from '@/lib/magazine/schema';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import type { MagazineDoc, MagazineState } from '@/types/magazine';

export const MAGAZINE_SETTING_KEYS = {
  draft: 'leafthrough.layout.draft',
  published: 'leafthrough.layout.published',
  version: 'leafthrough.layout.version',
} as const;

export type MagazineResetTarget = 'published' | 'scaffold';

export type MagazineMutationResult =
  | { ok: true; state: MagazineState; warnings?: string[] }
  | {
      ok: false;
      status: 400 | 404 | 409;
      error: string;
      issues?: string[];
      warnings?: string[];
    };

const VERSION_CONFLICT_MESSAGE =
  'Dokumen sudah diubah di tab/sesi lain. Muat ulang dulu sebelum menyimpan.';

const SITE_R2_PATH_PATTERN = /(?:^|\/)sites\/([^/?#]+)\//;

function isMediaOwnedBySite(url: string, siteId: string): boolean {
  const match = SITE_R2_PATH_PATTERN.exec(url);
  if (!match) return true;
  try {
    return decodeURIComponent(match[1]) === siteId;
  } catch {
    // Percent-encoding rusak (mis. `/sites/%/x`) — tolak sebagai media asing,
    // jangan biarkan URIError menjatuhkan simpan draft dengan 500.
    return false;
  }
}

function findForeignMediaIssues(doc: MagazineDoc, siteId: string): string[] {
  const issues: string[] = [];
  doc.pages.forEach((page, pageIndex) => {
    if (page.background?.kind === 'image' && page.background.value) {
      if (!isMediaOwnedBySite(page.background.value, siteId)) {
        issues.push(`Halaman ${pageIndex + 1}: URL latar bukan milik situs ini.`);
      }
    }
    page.blocks.forEach((block) => {
      if (block.content.mediaUrl && !isMediaOwnedBySite(block.content.mediaUrl, siteId)) {
        issues.push(`Halaman ${pageIndex + 1}: media blok ${block.id} bukan milik situs ini.`);
      }
    });
  });
  return issues;
}

async function readStoredDoc(key: string): Promise<MagazineDoc | null> {
  const raw = await getSiteSetting<unknown>(SITE_ID, key);
  if (raw === null || raw === undefined) return null;
  const parsed = safeParseMagazineDoc(raw);
  if (!parsed.ok) {
    console.warn(`[magazineLayoutService] Dokumen tersimpan tidak valid (${key}):`, parsed.issues);
    return null;
  }
  return parsed.doc;
}

async function readVersion(): Promise<number> {
  const raw = await getSiteSetting<unknown>(SITE_ID, MAGAZINE_SETTING_KEYS.version);
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
}

async function readSiteName(): Promise<string> {
  try {
    const rows = await queryD1<{ name: string | null }>(
      `SELECT name FROM sites WHERE id = ? LIMIT 1`,
      [SITE_ID]
    );
    const name = rows[0]?.name?.trim();
    return name || 'Portfolio';
  } catch (error) {
    console.warn('[magazineLayoutService] Gagal membaca nama situs, pakai fallback:', error);
    return 'Portfolio';
  }
}

/**
 * Baca draft + published + versi. Jika draft belum ada, scaffold 4 halaman
 * dibuat dan disimpan (GET pertama tidak pernah mengembalikan majalah kosong).
 */
export async function getMagazineState(): Promise<MagazineState> {
  const [draft, published, version] = await Promise.all([
    readStoredDoc(MAGAZINE_SETTING_KEYS.draft),
    readStoredDoc(MAGAZINE_SETTING_KEYS.published),
    readVersion(),
  ]);

  if (draft) {
    return { draft, published, version };
  }

  const scaffold = createScaffoldDoc({ siteName: await readSiteName() });
  const nextVersion = version + 1;
  const committed = await commitVersionedSiteSettings({
    siteId: SITE_ID,
    versionKey: MAGAZINE_SETTING_KEYS.version,
    expectedVersion: version,
    nextVersion,
    entries: [{ key: MAGAZINE_SETTING_KEYS.draft, value: scaffold }],
  });

  if (!committed) {
    const [latestDraft, latestPublished, latestVersion] = await Promise.all([
      readStoredDoc(MAGAZINE_SETTING_KEYS.draft),
      readStoredDoc(MAGAZINE_SETTING_KEYS.published),
      readVersion(),
    ]);
    if (latestDraft) {
      return { draft: latestDraft, published: latestPublished, version: latestVersion };
    }
  }

  return { draft: scaffold, published, version: nextVersion };
}

/**
 * Simpan draft. `input` divalidasi & dinormalisasi dulu. Draft boleh berisi
 * jumlah halaman ganjil; publish yang menolaknya.
 */
export async function saveMagazineDraft(
  input: unknown,
  baseVersion: number
): Promise<MagazineMutationResult> {
  const parsed = safeParseMagazineDoc(input);
  if (!parsed.ok) {
    return {
      ok: false,
      status: 400,
      error: 'Dokumen tidak valid.',
      issues: parsed.issues,
    };
  }

  const mediaIssues = findForeignMediaIssues(parsed.doc, SITE_ID);
  if (mediaIssues.length > 0) {
    return {
      ok: false,
      status: 400,
      error: 'Media tidak diizinkan untuk situs ini.',
      issues: mediaIssues,
    };
  }

  const [published, version] = await Promise.all([
    readStoredDoc(MAGAZINE_SETTING_KEYS.published),
    readVersion(),
  ]);

  if (baseVersion !== version) {
    return { ok: false, status: 409, error: VERSION_CONFLICT_MESSAGE };
  }

  const nextVersion = baseVersion + 1;
  const committed = await commitVersionedSiteSettings({
    siteId: SITE_ID,
    versionKey: MAGAZINE_SETTING_KEYS.version,
    expectedVersion: baseVersion,
    nextVersion,
    entries: [{ key: MAGAZINE_SETTING_KEYS.draft, value: parsed.doc }],
  });
  if (!committed) {
    return { ok: false, status: 409, error: VERSION_CONFLICT_MESSAGE };
  }

  return {
    ok: true,
    state: { draft: parsed.doc, published, version: nextVersion },
  };
}

/**
 * Publish: validasi draft (wajib genap & lengkap), salin ke published,
 * naikkan versi. Draft tidak diubah.
 */
export async function publishMagazine(baseVersion: number): Promise<MagazineMutationResult> {
  const [draft, version] = await Promise.all([
    readStoredDoc(MAGAZINE_SETTING_KEYS.draft),
    readVersion(),
  ]);

  if (!draft) {
    return { ok: false, status: 404, error: 'Belum ada draft untuk di-publish.' };
  }

  if (baseVersion !== version) {
    return { ok: false, status: 409, error: VERSION_CONFLICT_MESSAGE };
  }

  const check = checkPublishable(draft);
  const mediaIssues = findForeignMediaIssues(draft, SITE_ID);
  const allIssues = [...check.issues, ...mediaIssues];
  if (allIssues.length > 0) {
    return {
      ok: false,
      status: 400,
      error: 'Draft belum bisa dipublish.',
      issues: allIssues,
      warnings: check.warnings,
    };
  }

  const nextVersion = baseVersion + 1;
  const committed = await commitVersionedSiteSettings({
    siteId: SITE_ID,
    versionKey: MAGAZINE_SETTING_KEYS.version,
    expectedVersion: baseVersion,
    nextVersion,
    entries: [{ key: MAGAZINE_SETTING_KEYS.published, value: draft }],
  });
  if (!committed) {
    return { ok: false, status: 409, error: VERSION_CONFLICT_MESSAGE };
  }

  return {
    ok: true,
    state: { draft, published: draft, version: nextVersion },
    warnings: check.warnings,
  };
}

/**
 * Reset draft ke published terakhir, atau ke scaffold baru. Published tidak
 * pernah diubah oleh reset (hanya publish yang mengubahnya).
 */
export async function resetMagazine(
  target: MagazineResetTarget,
  baseVersion: number
): Promise<MagazineMutationResult> {
  const [published, version] = await Promise.all([
    readStoredDoc(MAGAZINE_SETTING_KEYS.published),
    readVersion(),
  ]);

  if (baseVersion !== version) {
    return { ok: false, status: 409, error: VERSION_CONFLICT_MESSAGE };
  }

  let nextDraft: MagazineDoc;
  if (target === 'published') {
    if (!published) {
      return { ok: false, status: 404, error: 'Belum ada versi published untuk dimuat.' };
    }
    nextDraft = published;
  } else {
    nextDraft = createScaffoldDoc({ siteName: await readSiteName() });
  }

  const nextVersion = baseVersion + 1;
  const committed = await commitVersionedSiteSettings({
    siteId: SITE_ID,
    versionKey: MAGAZINE_SETTING_KEYS.version,
    expectedVersion: baseVersion,
    nextVersion,
    entries: [{ key: MAGAZINE_SETTING_KEYS.draft, value: nextDraft }],
  });
  if (!committed) {
    return { ok: false, status: 409, error: VERSION_CONFLICT_MESSAGE };
  }

  return {
    ok: true,
    state: { draft: nextDraft, published, version: nextVersion },
  };
}

/** Dokumen published untuk renderer publik (null = belum pernah publish). */
export async function getPublishedMagazine(): Promise<MagazineDoc | null> {
  return readStoredDoc(MAGAZINE_SETTING_KEYS.published);
}

/**
 * Versi aman untuk render halaman publik/build: kegagalan D1 tidak boleh
 * menjatuhkan homepage klien. Mengembalikan `null` → renderer memakai
 * scaffold "Majalah belum disusun".
 */
export async function getPublishedMagazineSafe(): Promise<MagazineDoc | null> {
  try {
    return await getPublishedMagazine();
  } catch (error) {
    console.warn('[magazineLayoutService] Gagal membaca layout published:', error);
    return null;
  }
}
