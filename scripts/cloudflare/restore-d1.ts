#!/usr/bin/env tsx
/**
 * Restore a D1 backup into a staging/restore database.
 *
 * Default mode is dry-run validation. Applying to the current production
 * database is blocked unless explicit danger flags are passed.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { D1_SCHEMA_QUERIES } from '../../src/lib/d1-schema';
import { SHARED_SCHEMA_QUERIES } from '../../src/crud/shared/db/schema';
import { parseEnv } from '../onboarding/env-file';
import { resolveArchiveConfigPath } from '../onboarding/portal-clients';
import {
  D1BackupFile,
  D1ConfigOverride,
  D1Param,
  getCurrentD1DatabaseId,
  getRestoreD1DatabaseId,
  hasFlag,
  loadBackupEnv,
  queryD1ForDatabase,
  quoteIdentifier,
  readArgValue,
  readJson,
  RESTORE_TABLE_ORDER,
} from './backup-common';

type Options = {
  backupFile?: string;
  clientFolder?: string;
  targetDatabaseId?: string;
  apply: boolean;
  yes: boolean;
  allowCurrentDatabase: boolean;
  dangerAllowProductionOverwrite: boolean;
  help: boolean;
};

function printHelp() {
  console.log(`Usage:
  npx tsx scripts/cloudflare/restore-d1.ts --backup <file> [options]

Options:
  --backup <file>                         d1-backup.json from backup:d1.
  --client <folder>                       Read D1 credentials from arsip-klien/<folder>/config.env.
  --target-database-id <id>               Restore target. Defaults to CLOUDFLARE_D1_RESTORE_DATABASE_ID.
  --apply                                 Write to target database. Default is dry-run.
  --yes, -y                               Skip interactive confirmation.
  --allow-current-database                Allow current CLOUDFLARE_D1_DATABASE_ID as target.
  --i-understand-this-can-overwrite-production
                                           Required with --apply when target is the current database.
  --help, -h                              Show this help.

Examples:
  npm run restore:d1 -- --backup backups/d1/<timestamp>/d1-backup.json
  npm run restore:d1 -- --backup backups/d1/<timestamp>/d1-backup.json --target-database-id <staging-db-id> --apply
  npm run restore:d1 -- --client 01_klien --backup <file> --target-database-id <staging-db-id> --apply
`);
}

export function parseArgs(argv: string[]): Options {
  const clientFolder = readArgValue(argv, '--client');
  return {
    backupFile: readArgValue(argv, '--backup'),
    clientFolder,
    // Saat --client dipakai, abaikan CLOUDFLARE_D1_RESTORE_DATABASE_ID milik owner
    // agar tidak mengirim database ID owner ke akun Cloudflare klien.
    targetDatabaseId:
      readArgValue(argv, '--target-database-id') ||
      (clientFolder ? undefined : getRestoreD1DatabaseId()),
    apply: hasFlag(argv, '--apply'),
    yes: hasFlag(argv, '--yes') || hasFlag(argv, '-y'),
    allowCurrentDatabase: hasFlag(argv, '--allow-current-database'),
    dangerAllowProductionOverwrite: hasFlag(argv, '--i-understand-this-can-overwrite-production'),
    help: hasFlag(argv, '--help') || hasFlag(argv, '-h'),
  };
}

function validateBackup(backup: D1BackupFile) {
  if (backup.kind !== 'portfolio-os-d1-backup' || backup.version !== 1) {
    throw new Error('Unsupported backup file. Expected portfolio-os-d1-backup version 1.');
  }

  for (const table of backup.manifest.tables) {
    quoteIdentifier(table.name);
    table.columns.forEach(quoteIdentifier);

    const tableData = backup.tables[table.name];
    if (!tableData) {
      throw new Error(`Backup is missing table payload: ${table.name}`);
    }

    if (tableData.rows.length !== table.rowCount) {
      throw new Error(
        `Backup row count mismatch for ${table.name}: manifest=${table.rowCount}, rows=${tableData.rows.length}`
      );
    }
  }
}

function getRestoreOrder(backup: D1BackupFile) {
  const available = new Set(backup.manifest.tables.map((table) => table.name));
  const ordered = RESTORE_TABLE_ORDER.filter((table) => available.has(table));
  const extra = [...available].filter((table) => !ordered.includes(table as never)).sort();
  return [...ordered, ...extra];
}

async function confirm(question: string) {
  const rl = createInterface({ input, output });
  try {
    const answer = await rl.question(`${question} [y/N] `);
    return /^y(es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

const SELF_HEAL_TABLE_COLUMNS: ReadonlyArray<{
  table: string;
  columns: ReadonlyArray<[string, string]>;
}> = [
  {
    table: 'app_kv',
    columns: [
      ['id', 'ALTER TABLE app_kv ADD COLUMN id TEXT'],
      ['created_at', 'ALTER TABLE app_kv ADD COLUMN created_at TEXT'],
    ],
  },
  {
    table: 'projects',
    columns: [
      ['metadata_json', 'ALTER TABLE projects ADD COLUMN metadata_json TEXT'],
      ['order_index', 'ALTER TABLE projects ADD COLUMN order_index INTEGER NOT NULL DEFAULT 0'],
      ['cover_media_id', 'ALTER TABLE projects ADD COLUMN cover_media_id TEXT'],
    ],
  },
  {
    table: 'media_assets',
    columns: [
      ['sort_order', 'ALTER TABLE media_assets ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0'],
      ['alt_text', 'ALTER TABLE media_assets ADD COLUMN alt_text TEXT'],
      ['updated_at', 'ALTER TABLE media_assets ADD COLUMN updated_at TEXT'],
    ],
  },
  {
    table: 'sites',
    columns: [
      ['active_template_key', 'ALTER TABLE sites ADD COLUMN active_template_key TEXT DEFAULT "os-desktop"'],
      [
        'client_slug_change_count',
        'ALTER TABLE sites ADD COLUMN client_slug_change_count INTEGER NOT NULL DEFAULT 0',
      ],
      ['client_slug_changed_at', 'ALTER TABLE sites ADD COLUMN client_slug_changed_at TEXT'],
    ],
  },
  {
    table: 'orders',
    columns: [
      ['template_id', 'ALTER TABLE orders ADD COLUMN template_id TEXT'],
      ['access_token_hash', 'ALTER TABLE orders ADD COLUMN access_token_hash TEXT'],
      ['cancel_reason', 'ALTER TABLE orders ADD COLUMN cancel_reason TEXT'],
      ['payment_proof_url', 'ALTER TABLE orders ADD COLUMN payment_proof_url TEXT'],
      ['site_url', 'ALTER TABLE orders ADD COLUMN site_url TEXT'],
      ['provisioned_at', 'ALTER TABLE orders ADD COLUMN provisioned_at TEXT'],
      ['subtotal', 'ALTER TABLE orders ADD COLUMN subtotal INTEGER NOT NULL DEFAULT 0'],
      ['discount_total', 'ALTER TABLE orders ADD COLUMN discount_total INTEGER NOT NULL DEFAULT 0'],
      ['coupon_code', 'ALTER TABLE orders ADD COLUMN coupon_code TEXT'],
      ['terms_accepted_at', 'ALTER TABLE orders ADD COLUMN terms_accepted_at TEXT'],
      ['qris_detected_at', 'ALTER TABLE orders ADD COLUMN qris_detected_at TEXT'],
      ['is_test', 'ALTER TABLE orders ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0'],
      ['refund_required', 'ALTER TABLE orders ADD COLUMN refund_required INTEGER NOT NULL DEFAULT 0'],
      ['refund_proof_url', 'ALTER TABLE orders ADD COLUMN refund_proof_url TEXT'],
      ['refunded_at', 'ALTER TABLE orders ADD COLUMN refunded_at TEXT'],
    ],
  },
];

export async function healTargetTableColumns(
  databaseId: string,
  override?: D1ConfigOverride,
  queryFn: typeof queryD1ForDatabase = queryD1ForDatabase
) {
  for (const { table, columns } of SELF_HEAL_TABLE_COLUMNS) {
    const info = await queryFn<{ name: string }>(
      databaseId,
      `PRAGMA table_info(${quoteIdentifier(table)})`,
      [],
      override
    );
    if (info.length === 0) continue;

    const existing = new Set(info.map((column) => column.name));
    for (const [columnName, alterSql] of columns) {
      if (!existing.has(columnName)) {
        await queryFn(databaseId, alterSql, [], override);
      }
    }
  }
}

export async function validateTargetColumns(
  databaseId: string,
  tableOrder: string[],
  backup: D1BackupFile,
  override?: D1ConfigOverride,
  queryFn: typeof queryD1ForDatabase = queryD1ForDatabase
) {
  for (const table of tableOrder) {
    const tableData = backup.tables[table];
    if (!tableData || tableData.columns.length === 0) continue;

    const info = await queryFn<{ name: string }>(
      databaseId,
      `PRAGMA table_info(${quoteIdentifier(table)})`,
      [],
      override
    );
    if (info.length === 0) {
      throw new Error(`Target table "${table}" does not exist before restore.`);
    }

    const existing = new Set(info.map((column) => column.name));
    const missing = tableData.columns.filter((column) => !existing.has(column));
    if (missing.length > 0) {
      throw new Error(
        `Target table "${table}" is missing column(s) required by backup: ${missing.join(', ')}`
      );
    }
  }
}

export async function bootstrapTarget(databaseId: string, override?: D1ConfigOverride) {
  // Jalankan SHARED_SCHEMA_QUERIES lebih dulu, lalu self-healing ALTER TABLE
  // sebelum D1_SCHEMA_QUERIES membuat index pada kolom tambahan (order_index,
  // sort_order), supaya DB lama ikut sehat sebelum DELETE FROM dijalankan.
  for (const sql of SHARED_SCHEMA_QUERIES) {
    await queryD1ForDatabase(databaseId, sql, [], override);
  }

  await healTargetTableColumns(databaseId, override);

  for (const sql of D1_SCHEMA_QUERIES) {
    await queryD1ForDatabase(databaseId, sql, [], override);
  }

  await healTargetTableColumns(databaseId, override);
}

async function countTargetRows(
  databaseId: string,
  tables: string[],
  override?: D1ConfigOverride
) {
  const counts: Record<string, number> = {};

  for (const table of tables) {
    try {
      const rows = await queryD1ForDatabase<{ count: number }>(
        databaseId,
        `SELECT COUNT(*) as count FROM ${quoteIdentifier(table)}`,
        [],
        override
      );
      counts[table] = Number(rows[0]?.count || 0);
    } catch {
      counts[table] = 0;
    }
  }

  return counts;
}

function rowParams(row: Record<string, unknown>, columns: string[]) {
  return columns.map((column) => {
    const value = row[column];
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return value;
    }

    return JSON.stringify(value);
  }) as D1Param[];
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  if (!options.backupFile) throw new Error('--backup is required.');

  const backup = await readJson<D1BackupFile>(options.backupFile);
  validateBackup(backup);

  let d1Override: D1ConfigOverride | undefined;
  let clientDatabaseId = '';
  if (options.clientFolder) {
    const archiveDir = path.resolve(process.cwd(), 'arsip-klien');
    const configPath = resolveArchiveConfigPath(archiveDir, options.clientFolder);
    if (!configPath) {
      throw new Error(`Arsip klien tidak valid atau tidak ditemukan: ${options.clientFolder}`);
    }
    const clientEnv = parseEnv(fs.readFileSync(configPath, 'utf-8'));
    const accountId = (clientEnv.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = (clientEnv.CLOUDFLARE_D1_API_TOKEN || clientEnv.CLOUDFLARE_API_TOKEN || '').trim();
    clientDatabaseId = (clientEnv.CLOUDFLARE_D1_DATABASE_ID || '').trim();
    if (!accountId || !apiToken || !clientDatabaseId) {
      throw new Error(`Kredensial D1 pada arsip ${options.clientFolder} tidak lengkap.`);
    }
    d1Override = { accountId, apiToken };
  }

  const currentDatabaseId = options.clientFolder ? clientDatabaseId : getCurrentD1DatabaseId();
  const targetDatabaseId = options.targetDatabaseId || currentDatabaseId;
  if (!targetDatabaseId) {
    throw new Error(
      'Restore target missing. Set CLOUDFLARE_D1_RESTORE_DATABASE_ID or pass --target-database-id.'
    );
  }

  const usingCurrentDatabase = Boolean(currentDatabaseId && targetDatabaseId === currentDatabaseId);
  if (options.apply && usingCurrentDatabase && !options.allowCurrentDatabase) {
    throw new Error(
      'Refusing to use current CLOUDFLARE_D1_DATABASE_ID as restore target. Use a staging DB via CLOUDFLARE_D1_RESTORE_DATABASE_ID or --target-database-id.'
    );
  }

  if (
    options.apply &&
    usingCurrentDatabase &&
    !options.dangerAllowProductionOverwrite
  ) {
    throw new Error(
      'Refusing destructive restore into current database. Pass --i-understand-this-can-overwrite-production only if this is truly intended.'
    );
  }

  const tableOrder = getRestoreOrder(backup);
  const beforeCounts = await countTargetRows(targetDatabaseId, tableOrder, d1Override);

  console.log('D1 restore validation');
  console.log(`Mode       : ${options.apply ? 'apply' : 'dry-run'}`);
  if (options.clientFolder) console.log(`Client     : ${options.clientFolder}`);
  console.log(`Backup     : ${options.backupFile}`);
  console.log(`Generated  : ${backup.generatedAt}`);
  console.log(`Target     : ${usingCurrentDatabase ? 'current database' : 'restore/staging database'}`);
  console.log(`Tables     : ${tableOrder.length}`);
  console.log('');
  tableOrder.forEach((table) => {
    const incoming = backup.tables[table]?.rows.length || 0;
    console.log(`- ${table}: target currently ${beforeCounts[table] || 0}, incoming ${incoming}`);
  });

  if (!options.apply) {
    console.log('');
    console.log('Dry-run only. No D1 rows were changed.');
    return;
  }

  if (!options.yes) {
    const ok = await confirm('This will delete and replace rows in the target database. Continue?');
    if (!ok) {
      console.log('Canceled.');
      return;
    }
  }

  await bootstrapTarget(targetDatabaseId, d1Override);
  await validateTargetColumns(targetDatabaseId, tableOrder, backup, d1Override);

  const deleteOrder = [...tableOrder].reverse();
  for (const table of deleteOrder) {
    await queryD1ForDatabase(
      targetDatabaseId,
      `DELETE FROM ${quoteIdentifier(table)}`,
      [],
      d1Override
    );
  }

  for (const table of tableOrder) {
    const tableData = backup.tables[table];
    if (!tableData) continue;

    const columns = tableData.columns;
    if (columns.length === 0 || tableData.rows.length === 0) continue;

    const quotedColumns = columns.map(quoteIdentifier).join(', ');
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${quoteIdentifier(table)} (${quotedColumns}) VALUES (${placeholders})`;

    for (const row of tableData.rows) {
      await queryD1ForDatabase(targetDatabaseId, sql, rowParams(row, columns), d1Override);
    }
  }

  const afterCounts = await countTargetRows(targetDatabaseId, tableOrder, d1Override);
  console.log('');
  console.log('Restore apply completed.');
  tableOrder.forEach((table) => {
    console.log(`- ${table}: ${afterCounts[table] || 0} rows`);
  });
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  loadBackupEnv();
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
