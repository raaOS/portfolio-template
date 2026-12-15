/**
 * Monitor pemakaian R2 lintas akun klien (keputusan owner 2026-10-27).
 *
 * Latar: 1 klien = 1 akun Cloudflare (D1 + R2 + Worker sendiri). Billing R2
 * kini WAJIB memakai payment method milik klien (BUKAN kartu owner) dan kuota
 * media dikunci 9,9 GB (< free tier R2 10 GB, lihat MAX_STORAGE_MB di
 * src/lib/product/siteQuota.ts) supaya kartu klien tidak pernah ditagih.
 *
 * Skrip ini menjawab pertanyaan "akun mana yang over?" dalam satu tabel:
 *
 *   npx tsx scripts/cloudflare/monitor-client-usage.ts
 *   npx tsx scripts/cloudflare/monitor-client-usage.ts --json
 *   npx tsx scripts/cloudflare/monitor-client-usage.ts --days 2
 *   npx tsx scripts/cloudflare/monitor-client-usage.ts --path arsip-klien
 *
 * Sumber data:
 *  1. Status langganan R2 akun (GET /r2/buckets) — permission "Workers R2
 *     Storage" yang sudah ada di token arsip.
 *  2. Storage R2 aktual via Cloudflare GraphQL Analytics
 *     (r2StorageAdaptiveGroups, sumber yang dipakai invoice Cloudflare).
 *     Header quota eksplisit: token klien perlu permission tambahan
 *     "Account Analytics: Read". Tanpa itu skrip bilang JUJUR token mana yang
 *     perlu diperbarui, tidak menebak angka.
 *
 * Read-only. Tidak menghapus apa pun. Exit code: 1 kalau ada akun melewati
 * cap kuota 9,9 GB (berguna untuk dipanggil dari pipeline/status board).
 */

import fs from 'fs';
import path from 'path';
import { parseEnv } from '../onboarding/env-file';

const BYTES_PER_MB = 1024 * 1024;
/** Free tier R2 Cloudflare: 10 GB-month/bulan (asumsi GiB ala Cloudflare). */
const FREE_TIER_BYTES = 10 * 1024 ** 3;
/** Cap kuota template: MAX_STORAGE_MB (9,9 GB) di src/lib/product/siteQuota.ts. */
const CAP_MB = 10137;
const CAP_BYTES = CAP_MB * BYTES_PER_MB;

interface ClientUsage {
  folderName: string;
  clientName: string;
  clientSlug: string;
  r2Activated: boolean | null;
  r2StatusDetail: string;
  storageBytes: number | null;
  storageMb: number | null;
  source: 'graphql' | null;
  status: 'OK' | 'PERHATIAN' | 'WASPADA' | 'BAHAYA' | 'DATA_TIDAK_TERBACA';
  note: string;
}

function formatMb(bytes: number | null) {
  if (bytes === null) return '-';
  return `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
}

function gbLabel(bytes: number) {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

function classify(storageBytes: number): ClientUsage['status'] {
  if (storageBytes > CAP_BYTES) return 'BAHAYA';
  if (storageBytes > 0.9 * CAP_BYTES) return 'WASPADA';
  if (storageBytes > 0.7 * CAP_BYTES) return 'PERHATIAN';
  return 'OK';
}

interface CfEnvelope {
  success?: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  result?: unknown;
}

async function cfFetch(
  accountId: string,
  apiToken: string,
  pathname: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; json: CfEnvelope | null }> {
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}${pathname}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    const json = (await res.json().catch(() => null)) as CfEnvelope | null;
    return { ok: res.ok && json?.success !== false, status: res.status, json };
  } catch {
    return { ok: false, status: 0, json: null };
  }
}

async function checkR2Subscription(
  accountId: string,
  apiToken: string
): Promise<{ activated: boolean | null; detail: string }> {
  const res = await cfFetch(accountId, apiToken, '/r2/buckets?per_page=1');
  if (res.ok) return { activated: true, detail: 'R2 aktif' };
  const firstError = res.json?.errors?.[0];
  if (firstError?.code === 10042) return { activated: false, detail: 'R2 belum Enable (billing belum punya payment method)' };
  return {
    activated: null,
    detail: `Tidak bisa memastikan status R2 (${firstError?.message || `HTTP ${res.status || 'tanpa respons'}`})`,
  };
}

interface R2StoragePoint {
  bucketName: string;
  datetimeHour: string;
  storageBytes: number;
}

/**
 * Ambil titik pemakaian storage R2 maksimum dalam jendela waktu via GraphQL
 * Analytics. Storage R2 = gauge (ukuran objek pada satu titik), bukan counter,
 * jadi tingkat akun: ambil MAX payloadSize per bucket lintas titik jendela,
 * lalu jumlahkan puncak antar bucket (klien hanya punya 1 bucket media, tapi
 * kalau ada bucket lain tetap masuk hitungan).
 */
async function fetchR2StorageViaGraphQL(
  accountId: string,
  apiToken: string,
  days: number
): Promise<{ ok: true; points: R2StoragePoint[]; maxTotalBytes: number } | { ok: false; error: string; isUnauthorized: boolean }> {
  const endDate = new Date();
  const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);
  // Field sesuai docs Cloudflare (r2/platform/metrics-analytics): storage
  // dataset tidak punya `sum.storageBytes` — yang ada `max.payloadSize`.
  // (Uji riil 2026-10-27: query `sum { storageBytes }` dibalas error GraphQL
  // "unknown field sum" dengan data: null, bukan 403.)
  const query = `
    query R2Storage($accountTag: string!, $startDate: Time!, $endDate: Time!) {
      viewer {
        accounts(filter: { accountTag: $accountTag }) {
          r2StorageAdaptiveGroups(
            limit: 10000
            filter: { datetime_geq: $startDate, datetime_leq: $endDate }
          ) {
            dimensions {
              bucketName
              datetime
            }
            max {
              payloadSize
              metadataSize
            }
          }
        }
      }
    }
  `;
  try {
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables: {
          accountTag: accountId,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
      }),
    });
    const json = (await res.json().catch(() => null)) as
      | {
          errors?: Array<{ message?: string }>;
          data?: { viewer?: { accounts?: Array<{ r2StorageAdaptiveGroups?: Array<{ dimensions?: { bucketName?: string; datetime?: string }; max?: { payloadSize?: number; metadataSize?: number } }> }> } };
        }
      | null;

    if (res.status === 403 || res.status === 401) {
      const msg = json?.errors?.[0]?.message || `HTTP ${res.status}`;
      return {
        ok: false,
        error: `Token arsip klien belum punya permission GraphQL Analytics ("Account Analytics: Read"). ${msg}`,
        isUnauthorized: true,
      };
    }
    // GraphQL HTTP 200 tetap bisa gagal (data: null + errors[]) — lapor jujur,
    // jangan jatuh ke "tidak ada data" yang menyesatkan (bug tertangkap uji
    // riil 2026-10-27: "unknown field sum" dulunya dilaporkan empty-window).
    if (json?.errors?.length) {
      return {
        ok: false,
        error: `GraphQL menolak query: ${json.errors.map((e) => e.message || 'tanpa pesan').join('; ')}`,
        isUnauthorized: false,
      };
    }
    const groupRows = json?.data?.viewer?.accounts?.[0]?.r2StorageAdaptiveGroups || [];
    // Ambil tekanan MAX payloadSize+metadataSize per bucket lintas titik jendela.
    // Math.max agar bucket 0-byte tetap tercatat (bug uji riil 2026-10-27:
    // `bytes > prev || 0` membuang semua titik kosong → salah lapor idle).
    const peakByBucket = new Map<string, number>();
    for (const row of groupRows) {
      const bucketName = String(row.dimensions?.bucketName || 'unknown');
      const bytes = Number(row.max?.payloadSize || 0) + Number(row.max?.metadataSize || 0);
      peakByBucket.set(bucketName, Math.max(bytes, peakByBucket.get(bucketName) ?? 0));
    }
    const points: R2StoragePoint[] = [];
    let maxTotalBytes = 0;
    for (const [bucketName, bytes] of peakByBucket.entries()) {
      points.push({ bucketName, datetimeHour: '*', storageBytes: bytes });
      maxTotalBytes += bytes;
    }
    if (points.length === 0) {
      return { ok: false, error: 'Tidak ada data metric R2 dalam jendela waktu itu (metric muncul ~24h setelah aktivitas).', isUnauthorized: false };
    }
    return { ok: true, points, maxTotalBytes };
  } catch (err) {
    return { ok: false, error: (err as Error).message || 'gagal memanggil GraphQL', isUnauthorized: false };
  }
}

function readArchiveFolders(archiveDir: string): Array<{ folderName: string; env: Record<string, string> }> {
  if (!fs.existsSync(archiveDir)) return [];
  return fs
    .readdirSync(archiveDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    // Folder tanpa config.env (mis. arsip token custom-domain `uji-domain`,
    // `00_site-owner`) bukan target monitoring — lewati, tidak boleh crash
    // karena ENOENT (temuan uji riil 2026-10-27).
    .filter((entry) => fs.existsSync(path.join(archiveDir, entry.name, 'config.env')))
    .map((entry) => ({
      folderName: entry.name,
      env: parseEnv(fs.readFileSync(path.join(archiveDir, entry.name, 'config.env'), 'utf-8')),
    }))
    .filter((item) => item.env.CLOUDFLARE_ACCOUNT_ID && item.env.CLOUDFLARE_API_TOKEN);
}

async function measureClient(
  folderName: string,
  env: Record<string, string>,
  days: number
): Promise<ClientUsage> {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  const clientName = env.CUSTOMER_NAME || folderName;
  const clientSlug = env.CUSTOMER_SLUG || folderName;

  const r2Sub = await checkR2Subscription(accountId, apiToken);
  if (r2Sub.activated === false) {
    return {
      folderName,
      clientName,
      clientSlug,
      r2Activated: false,
      r2StatusDetail: r2Sub.detail,
      storageBytes: null,
      storageMb: null,
      source: null,
      status: 'DATA_TIDAK_TERBACA',
      note: 'Minta klien Enable R2 dengan payment method miliknya (bukan kartu owner).',
    };
  }

  const storage = await fetchR2StorageViaGraphQL(accountId, apiToken, days);
  if (!storage.ok) {
    return {
      folderName,
      clientName,
      clientSlug,
      r2Activated: r2Sub.activated,
      r2StatusDetail: r2Sub.detail,
      storageBytes: null,
      storageMb: null,
      source: null,
      status: 'DATA_TIDAK_TERBACA',
      note: `${storage.error}${storage.isUnauthorized ? '' : ' (metrik analitik delay ~24h, coba lagi besok)'}`,
    };
  }

  const status = classify(storage.maxTotalBytes);
  const note =
    status === 'BAHAYA'
      ? 'Melewati cap kuota 9,9 GB — periksa upload klien dan bersihkan media yang tidak terpakai; free tier berisiko tersentuh.'
      : status === 'WASPADA'
        ? 'Dalam 10% dari cap kuota — pantau lebih dekat.'
        : status === 'PERHATIAN'
          ? 'Melewati 70% cap kuota.'
          : `Aman (cap ${gbLabel(CAP_BYTES)})`;
  return {
    folderName,
    clientName,
    clientSlug,
    r2Activated: r2Sub.activated,
    r2StatusDetail: r2Sub.detail,
    storageBytes: storage.maxTotalBytes,
    storageMb: Number((storage.maxTotalBytes / BYTES_PER_MB).toFixed(1)),
    source: 'graphql',
    status,
    note,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const daysIndex = args.indexOf('--days');
  const daysEq = args.find((arg) => arg.startsWith('--days='));
  const daysValue = daysIndex !== -1 ? args[daysIndex + 1] : daysEq ? daysEq.split('=')[1] : undefined;
  const days = Math.max(1, Math.min(7, Number.parseInt(daysValue || '1', 10) || 1));
  const pathIndex = args.indexOf('--path');
  const pathEq = args.find((arg) => arg.startsWith('--path='));
  const pathValue = pathIndex !== -1 ? args[pathIndex + 1] : pathEq ? pathEq.split('=')[1] : undefined;
  const archiveDir = pathValue ? path.resolve(pathValue) : path.join(process.cwd(), 'arsip-klien');

  const folders = readArchiveFolders(archiveDir);
  if (folders.length === 0) {
    console.log(`Tidak ada arsip klien dengan kredensial di ${archiveDir}.`);
    return;
  }

  console.log(`Monitor pemakaian R2 ${folders.length} akun klien (jendela ${days} hari, cap ${gbLabel(CAP_BYTES)}):`);
  const results: ClientUsage[] = [];
  for (const folder of folders) {
    const usage = await measureClient(folder.folderName, folder.env, days);
    results.push(usage);
  }

  if (asJson) {
    console.log(JSON.stringify({ generatedAt: new Date().toISOString(), days, capMb: CAP_MB, results }, null, 2));
    return;
  }

  for (const r of results) {
    const storeLabel = formatMb(r.storageMb);
    console.log(
      `\n[${r.status}] ${r.clientName} (${r.clientSlug}) — arsip ${r.folderName}\n` +
        `  R2 langganan : ${r.r2StatusDetail}\n` +
        `  Storage      : ${storeLabel} dari cap ${gbLabel(CAP_BYTES)}\n` +
        `  Catatan      : ${r.note}`
    );
  }

  const danger = results.filter((r) => r.status === 'BAHAYA');
  if (danger.length > 0) {
    console.log(`\n⚠️ ${danger.length} akun melewati cap kuota 9,9 GB: ${danger.map((r) => r.clientSlug).join(', ')}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`Monitor gagal: ${(err as Error).message}`);
  process.exitCode = 1;
});
