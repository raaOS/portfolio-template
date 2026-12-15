/**
 * Jalur resmi owner untuk mengubah status situs klien (`active` / `suspended`)
 * dan/atau override kuota storage (`site_quota_overrides.storage_mb`) di D1 KLIEN.
 *
 * Kenapa CLI (bukan `/api/admin/sites`):
 * Deployment klien berjalan dengan `OWNER_MODE=false`, sehingga route
 * `/api/admin/sites` membalas 404 di URL klien. Perubahan status & kuota
 * dilakukan owner langsung terhadap D1 klien via kredensial di
 * `arsip-klien/<folder>/config.env`.
 *
 * Pemakaian:
 *   npx tsx scripts/cloudflare/set-site-status.ts --client <folder>
 *       → baca status & kuota saat ini (read-only)
 *   npx tsx scripts/cloudflare/set-site-status.ts --client <folder> --status suspended
 *       → dry-run rencana perubahan status
 *   npx tsx scripts/cloudflare/set-site-status.ts --client <folder> --status suspended --apply
 *       → tulis perubahan status ke D1 klien + verifikasi baca balik
 *   npx tsx scripts/cloudflare/set-site-status.ts --client <folder> --storage-mb 10000 --apply
 *       → set override kuota storage (MB) di `site_quota_overrides`
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_QUOTA_OVERRIDES_INDEX_SQL,
  SITE_QUOTA_OVERRIDES_TABLE_SQL,
} from '../../src/lib/d1-schema';
import { parseEnv } from '../onboarding/env-file';
import { queryD1ForDatabase } from './backup-common';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const ARCHIVE_DIR = path.join(ROOT_DIR, 'arsip-klien');

export type SiteStatus = 'active' | 'suspended';

export interface SetSiteStatusArgs {
  client: string;
  status?: SiteStatus;
  storageMb?: number;
  apply: boolean;
  help: boolean;
}

interface SiteRow {
  id: string;
  slug: string;
  name: string;
  status: string;
}

interface QuotaOverrideRow {
  storage_mb: number | null;
  project_limit: number | null;
  media_per_project: number | null;
}

export function parseSetSiteStatusArgs(
  argv: string[]
): { ok: true; value: SetSiteStatusArgs } | { ok: false; error: string } {
  let client = '';
  let status: SiteStatus | undefined;
  let storageMb: number | undefined;
  let apply = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (arg === '--apply') {
      apply = true;
      continue;
    }
    if (arg === '--client') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return { ok: false, error: 'Argumen --client wajib diikuti nama folder arsip.' };
      }
      client = next;
      i += 1;
      continue;
    }
    if (arg === '--status') {
      const next = argv[i + 1];
      if (next !== 'active' && next !== 'suspended') {
        return {
          ok: false,
          error: `Nilai --status tidak valid: "${next ?? ''}". Gunakan active atau suspended.`,
        };
      }
      status = next;
      i += 1;
      continue;
    }
    if (arg === '--storage-mb') {
      const next = argv[i + 1];
      if (!next || !/^\d+$/.test(next)) {
        return {
          ok: false,
          error: `Nilai --storage-mb harus bilangan bulat positif (MB), diterima "${next ?? ''}".`,
        };
      }
      const parsed = Number.parseInt(next, 10);
      if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        return { ok: false, error: 'Nilai --storage-mb harus lebih besar dari 0.' };
      }
      storageMb = parsed;
      i += 1;
      continue;
    }
    return { ok: false, error: `Argumen tidak dikenal: "${arg}".` };
  }

  if (!help && !client.trim()) {
    return { ok: false, error: 'Argumen --client <folder> wajib diisi.' };
  }

  return {
    ok: true,
    value: { client: client.trim(), status, storageMb, apply, help },
  };
}

/**
 * Validasi aman path folder arsip klien agar tidak bisa traversal keluar dari `arsip-klien/`.
 */
export function resolveClientConfigPath(
  archiveDir: string,
  folderRaw: string
): { ok: true; folder: string; configPath: string } | { ok: false; error: string } {
  const cleaned = folderRaw.trim().replace(/[\\/]+$/, '');
  if (
    !cleaned ||
    cleaned === '.' ||
    cleaned === '..' ||
    cleaned.includes('/') ||
    cleaned.includes('\\') ||
    cleaned.includes('..')
  ) {
    return { ok: false, error: `Nama folder arsip tidak valid: "${folderRaw}".` };
  }

  const baseDir = path.resolve(archiveDir);
  const targetDir = path.resolve(baseDir, cleaned);
  if (!targetDir.startsWith(`${baseDir}${path.sep}`)) {
    return { ok: false, error: `Path arsip keluar dari direktori yang diizinkan: "${folderRaw}".` };
  }

  return {
    ok: true,
    folder: cleaned,
    configPath: path.join(targetDir, 'config.env'),
  };
}

function printUsage() {
  console.log('Ubah status situs klien (active/suspended) atau override kuota storage.');
  console.log('');
  console.log('  npx tsx scripts/cloudflare/set-site-status.ts --client <folder>');
  console.log('      → tampilkan status situs & kuota storage saat ini (read-only)');
  console.log('  npx tsx scripts/cloudflare/set-site-status.ts --client <folder> [--status active|suspended] [--storage-mb N]');
  console.log('      → dry-run rencana perubahan (tidak menulis ke D1)');
  console.log('  npx tsx scripts/cloudflare/set-site-status.ts --client <folder> [--status active|suspended] [--storage-mb N] --apply');
  console.log('      → terapkan perubahan ke D1 klien + verifikasi baca balik');
}

async function main() {
  const parsedArgs = parseSetSiteStatusArgs(process.argv.slice(2));
  if (!parsedArgs.ok) {
    console.error(`✗ ${parsedArgs.error}`);
    printUsage();
    process.exit(1);
  }

  const args = parsedArgs.value;
  if (args.help) {
    printUsage();
    process.exit(0);
  }

  const resolved = resolveClientConfigPath(ARCHIVE_DIR, args.client);
  if (!resolved.ok) {
    console.error(`✗ ${resolved.error}`);
    process.exit(1);
  }

  if (!fs.existsSync(resolved.configPath)) {
    console.error(`✗ config.env tidak ditemukan di arsip-klien/${resolved.folder}.`);
    process.exit(1);
  }

  const clientEnv = parseEnv(fs.readFileSync(resolved.configPath, 'utf-8'));
  const accountId = clientEnv.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = clientEnv.CLOUDFLARE_D1_API_TOKEN || clientEnv.CLOUDFLARE_API_TOKEN;
  const databaseId = clientEnv.CLOUDFLARE_D1_DATABASE_ID;
  const wantedSiteId = (clientEnv.CUSTOMER_SITE_ID || '').trim();

  if (!accountId || !apiToken || !databaseId) {
    console.error(
      `✗ config.env ${resolved.folder} tidak lengkap (butuh CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN/CLOUDFLARE_D1_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID).`
    );
    process.exit(1);
  }

  process.env.CLOUDFLARE_ACCOUNT_ID = accountId;
  process.env.CLOUDFLARE_D1_API_TOKEN = apiToken;
  process.env.CLOUDFLARE_D1_DATABASE_ID = databaseId;

  const siteRows = await queryD1ForDatabase<SiteRow>(
    databaseId,
    'SELECT id, slug, name, status FROM sites'
  );
  if (siteRows.length !== 1) {
    console.error(
      `✗ D1 ${resolved.folder} berisi ${siteRows.length} baris sites (harus tepat 1). Tidak ada yang diubah.`
    );
    process.exit(1);
  }

  const site = siteRows[0];
  if (wantedSiteId && wantedSiteId !== site.id) {
    console.error(
      `✗ CUSTOMER_SITE_ID arsip ("${wantedSiteId}") ≠ id baris sites di D1 ("${site.id}"). Tidak ada yang diubah.`
    );
    process.exit(1);
  }

  let currentOverride: QuotaOverrideRow | null = null;
  let overrideTableReady = true;
  try {
    const overrideRows = await queryD1ForDatabase<QuotaOverrideRow>(
      databaseId,
      'SELECT storage_mb, project_limit, media_per_project FROM site_quota_overrides WHERE site_id = ? LIMIT 1',
      [site.id]
    );
    currentOverride = overrideRows[0] ?? null;
  } catch {
    overrideTableReady = false;
  }

  const hasMutation = args.status !== undefined || args.storageMb !== undefined;
  const currentStorageLabel =
    currentOverride?.storage_mb !== null && currentOverride?.storage_mb !== undefined
      ? `${currentOverride.storage_mb} MB (override)`
      : overrideTableReady
      ? 'default (5000 MB, tanpa override)'
      : 'default (tabel site_quota_overrides belum ada)';

  console.log(`Klien  : ${resolved.folder} (${site.id} / ${site.slug} — ${site.name})`);
  console.log(`Status : ${site.status}`);
  console.log(`Storage: ${currentStorageLabel}`);

  if (!hasMutation) {
    return;
  }

  console.log('');
  console.log('Rencana perubahan:');
  if (args.status !== undefined) {
    console.log(`- status     : ${site.status} → ${args.status}`);
  }
  if (args.storageMb !== undefined) {
    console.log(`- storage_mb : ${currentOverride?.storage_mb ?? '(default)'} → ${args.storageMb} MB`);
  }

  if (!args.apply) {
    console.log('');
    console.log('[DRY-RUN] Tidak ada perubahan yang ditulis ke D1. Tambahkan --apply untuk menerapkan.');
    return;
  }

  const now = new Date().toISOString();

  if (args.status !== undefined) {
    await queryD1ForDatabase(
      databaseId,
      'UPDATE sites SET status = ?, updated_at = ? WHERE id = ?',
      [args.status, now, site.id]
    );

    const verifyStatus = await queryD1ForDatabase<{ status: string }>(
      databaseId,
      'SELECT status FROM sites WHERE id = ? LIMIT 1',
      [site.id]
    );
    if (verifyStatus[0]?.status !== args.status) {
      console.error(
        `✗ Verifikasi status gagal — nilai di DB: ${verifyStatus[0]?.status ?? '(kosong)'}`
      );
      process.exit(1);
    }
    console.log(`✓ Status situs terverifikasi: ${verifyStatus[0].status}`);
  }

  if (args.storageMb !== undefined) {
    await queryD1ForDatabase(databaseId, SITE_QUOTA_OVERRIDES_TABLE_SQL);
    await queryD1ForDatabase(databaseId, SITE_QUOTA_OVERRIDES_INDEX_SQL);
    await queryD1ForDatabase(
      databaseId,
      `INSERT INTO site_quota_overrides (id, site_id, project_limit, storage_mb, media_per_project, created_at, updated_at)
       VALUES (?, ?, NULL, ?, NULL, ?, ?)
       ON CONFLICT(site_id)
       DO UPDATE SET storage_mb = excluded.storage_mb, updated_at = excluded.updated_at`,
      [crypto.randomUUID(), site.id, args.storageMb, now, now]
    );

    const verifyStorage = await queryD1ForDatabase<{ storage_mb: number | null }>(
      databaseId,
      'SELECT storage_mb FROM site_quota_overrides WHERE site_id = ? LIMIT 1',
      [site.id]
    );
    if (verifyStorage[0]?.storage_mb !== args.storageMb) {
      console.error(
        `✗ Verifikasi storage_mb gagal — nilai di DB: ${verifyStorage[0]?.storage_mb ?? '(null)'}`
      );
      process.exit(1);
    }
    console.log(`✓ Override storage_mb terverifikasi: ${verifyStorage[0].storage_mb} MB`);
  }
}

const isDirectRun =
  !process.env.VITEST &&
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).endsWith('set-site-status.ts');

if (isDirectRun) {
  main().catch((err) => {
    console.error(`✗ Gagal: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
