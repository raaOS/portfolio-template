#!/usr/bin/env tsx
/**
 * Maintenance Script: Reset Project Likes, Shares, and Clear Comments
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compareAndSetD1Value,
  deleteD1Value,
  getD1Value,
  queryD1,
  setD1Value,
} from '../../src/lib/cloudflareD1';
import { loadBackupEnv, readArgValue } from './backup-common';

interface ProjectViralRow {
  id: string;
  site_id: string;
  slug: string;
  title: string;
  metadata_json: string | null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function clearSiteComments(siteId?: string) {
  if (!siteId) {
    await deleteD1Value('comments');
    return;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await getD1Value<Record<string, unknown>>('comments');
    if (!isPlainRecord(current) || !(siteId in current)) return;

    const next = { ...current };
    delete next[siteId];
    if (Object.keys(next).length === 0) {
      await deleteD1Value('comments');
      return;
    }
    if (await compareAndSetD1Value('comments', current, next)) return;
  }

  throw new Error(`Failed to clear comments for site "${siteId}" after CAS retries`);
}

async function clearSiteMetrics(siteId?: string) {
  if (!siteId) {
    await deleteD1Value('metrics');
    return;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await getD1Value<Record<string, unknown>>('metrics');
    if (!isPlainRecord(current) || !isPlainRecord(current.metrics)) return;

    const inner = current.metrics;
    if (!(siteId in inner)) return;

    const nextInner = { ...inner };
    delete nextInner[siteId];
    const nextRoot = { ...current, metrics: nextInner };
    if (Object.keys(nextInner).length === 0 && Object.keys(current).length === 1) {
      await deleteD1Value('metrics');
      return;
    }
    if (await compareAndSetD1Value('metrics', current, nextRoot)) return;
  }

  throw new Error(`Failed to clear metrics for site "${siteId}" after CAS retries`);
}

export async function resetViralData(siteId?: string): Promise<{ updatedProjects: number }> {
  const normalizedSiteId = siteId?.trim() || undefined;
  const rows = normalizedSiteId
    ? await queryD1<ProjectViralRow>(
        'SELECT id, site_id, slug, title, metadata_json FROM projects WHERE site_id = ?',
        [normalizedSiteId]
      )
    : await queryD1<ProjectViralRow>(
        'SELECT id, site_id, slug, title, metadata_json FROM projects'
      );

  const now = new Date().toISOString();
  for (const row of rows) {
    let metadata: Record<string, unknown> = {};
    if (row.metadata_json) {
      try {
        const parsed: unknown = JSON.parse(row.metadata_json);
        if (isPlainRecord(parsed)) metadata = { ...parsed };
      } catch {
        metadata = {};
      }
    }

    metadata.likes = 0;
    metadata.shares = 0;
    metadata.initialCommentCount = 0;

    console.log(`- Resetting metrics for: "${row.title}" (${row.site_id}/${row.slug})`);
    await queryD1(
      'UPDATE projects SET metadata_json = ?, updated_at = ? WHERE id = ? AND site_id = ?',
      [JSON.stringify(metadata), now, row.id, row.site_id]
    );
  }

  await clearSiteComments(normalizedSiteId);
  await clearSiteMetrics(normalizedSiteId);
  await setD1Value('lastUpdated', now);

  return { updatedProjects: rows.length };
}

async function main() {
  const siteId = readArgValue(process.argv.slice(2), '--site-id');
  console.log(
    siteId
      ? `Resetting project metrics & comments for site "${siteId}"...`
      : 'Resetting project metrics & comments for all sites...'
  );

  const result = await resetViralData(siteId);
  console.log(`Reset ${result.updatedProjects} project(s), cleared comments/metrics, updated lastUpdated.`);
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  loadBackupEnv();
  main().catch((e) => {
    console.error('❌ Failed to reset project metrics:', e);
    process.exit(1);
  });
}
