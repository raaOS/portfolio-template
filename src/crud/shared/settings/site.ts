/**
 * Shared Core — Site Settings Service
 * CRUD for per-site settings in D1.
 *
 * @module
 */
import { queryD1, bootstrapD1Schema } from '@/crud/shared/db/connection';

export interface SiteSetting {
  key: string;
  value: unknown;
}

/**
 * Get a setting by key for a site.
 */
export async function getSiteSetting<T = unknown>(siteId: string, key: string): Promise<T | null> {
  await bootstrapD1Schema();
  const rows = await queryD1<{ setting_value: string }>(
    `SELECT setting_value FROM site_settings WHERE site_id = ? AND setting_key = ? LIMIT 1`,
    [siteId, key]
  );
  if (!rows[0]) return null;
  try {
    return JSON.parse(rows[0].setting_value) as T;
  } catch {
    return null;
  }
}

/**
 * Get all settings for a site.
 */
export async function getAllSiteSettings(siteId: string): Promise<SiteSetting[]> {
  await bootstrapD1Schema();
  const rows = await queryD1<{ setting_key: string; setting_value: string }>(
    `SELECT setting_key, setting_value FROM site_settings WHERE site_id = ?`,
    [siteId]
  );
  return rows.map((row) => ({
    key: row.setting_key,
    value: (() => { try { return JSON.parse(row.setting_value); } catch { return null; } })(),
  }));
}

/**
 * Set a setting for a site (upsert).
 */
export async function setSiteSetting(siteId: string, key: string, value: unknown): Promise<void> {
  await bootstrapD1Schema();
  const now = new Date().toISOString();
  await queryD1(
    `INSERT INTO site_settings (id, site_id, setting_key, setting_value, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(site_id, setting_key)
     DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`,
    [`setting_${siteId}_${key}`, siteId, key, JSON.stringify(value), now]
  );
}

export interface VersionedSiteSettingEntry {
  key: string;
  value: unknown;
}

/**
 * Tulis satu atau lebih `site_settings` secara atomik dengan syarat nilai
 * `versionKey` di D1 masih cocok dengan `expectedVersion` (CAS satu statement).
 * Mengembalikan `false` bila baris versi berubah di proses/tab lain.
 */
export async function commitVersionedSiteSettings(params: {
  siteId: string;
  versionKey: string;
  expectedVersion: number;
  nextVersion: number;
  entries: VersionedSiteSettingEntry[];
}): Promise<boolean> {
  await bootstrapD1Schema();
  const now = new Date().toISOString();
  const rows = [
    ...params.entries.filter((entry) => entry.key !== params.versionKey),
    { key: params.versionKey, value: params.nextVersion },
  ];

  const valuePlaceholders = rows.map(() => '(?, ?, ?, ?, ?)').join(', ');
  const sqlParams: Array<string | number | boolean | null> = [];
  for (const row of rows) {
    sqlParams.push(
      `setting_${params.siteId}_${row.key}`,
      params.siteId,
      row.key,
      JSON.stringify(row.value),
      now
    );
  }

  let whereClause: string;
  if (params.expectedVersion === 0) {
    whereClause = `NOT EXISTS (SELECT 1 FROM site_settings WHERE site_id = ? AND setting_key = ?)
       OR EXISTS (SELECT 1 FROM site_settings WHERE site_id = ? AND setting_key = ? AND setting_value = ?)`;
    sqlParams.push(
      params.siteId,
      params.versionKey,
      params.siteId,
      params.versionKey,
      JSON.stringify(0)
    );
  } else {
    whereClause = `EXISTS (SELECT 1 FROM site_settings WHERE site_id = ? AND setting_key = ? AND setting_value = ?)`;
    sqlParams.push(params.siteId, params.versionKey, JSON.stringify(params.expectedVersion));
  }

  const committed = await queryD1<{ setting_key: string }>(
    `INSERT INTO site_settings (id, site_id, setting_key, setting_value, updated_at)
     SELECT v.column1, v.column2, v.column3, v.column4, v.column5
     FROM (VALUES ${valuePlaceholders}) AS v
     WHERE ${whereClause}
     ON CONFLICT(site_id, setting_key)
     DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at
     RETURNING setting_key`,
    sqlParams
  );

  return committed.length > 0;
}

/**
 * Delete a setting for a site.
 */
export async function deleteSiteSetting(siteId: string, key: string): Promise<void> {
  await bootstrapD1Schema();
  await queryD1(
    `DELETE FROM site_settings WHERE site_id = ? AND setting_key = ?`,
    [siteId, key]
  );
}
