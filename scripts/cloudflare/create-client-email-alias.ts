/**
 * Buat / pastikan alias email klien lewat Cloudflare Email Routing API.
 *
 * Alias: `cf-<slug>@makeitbetter.my.id` -> forward ke destination Gmail owner
 * yang sudah Verified di akun Cloudflare owner.
 *
 * Pemakaian:
 *   npx tsx scripts/cloudflare/create-client-email-alias.ts <slug>
 *   npx tsx scripts/cloudflare/create-client-email-alias.ts <slug> --to m4keitbetter@gmail.com
 *   npx tsx scripts/cloudflare/create-client-email-alias.ts --help
 *
 * Env yang dibutuhkan (.env.local, owner-only):
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_EMAIL_ROUTING_API_TOKEN
 *     izin: Account > Email Routing Addresses: Read,
 *            Zone > Email Routing Rules: Edit,
 *            Zone > Zone: Read
 *
 * Idempoten: kalau aturan alias sudah ada dan sudah forward ke destination yang
 * sama, script tidak membuat duplikat. Tidak menyentuh catch-all.
 */
import path from 'node:path';
import { cfApi, type CfApi } from '../onboarding/cf-api';
import type { CfApiResult } from '../onboarding/custom-domain';
import { loadProductEnv } from './product-env';

export const CLIENT_ALIAS_DOMAIN = 'makeitbetter.my.id';
export const EMAIL_ROUTING_TOKEN_ENV = 'CLOUDFLARE_EMAIL_ROUTING_API_TOKEN';

export interface ClientEmailAliasArgs {
  slug: string;
  alias: string;
  to: string;
  help: boolean;
}

export interface DestinationAddress {
  email?: unknown;
  verified?: unknown;
}

export interface EmailRoutingRule {
  id?: unknown;
  name?: unknown;
  enabled?: unknown;
  matchers?: Array<{ field?: unknown; type?: unknown; value?: unknown }>;
  actions?: Array<{ type?: unknown; value?: unknown }>;
}

export type AliasResult =
  | { ok: true; alias: string; destination: string; created: boolean; message: string }
  | { ok: false; message: string };

function usage(): string {
  return [
    'Pemakaian:',
    '  npx tsx scripts/cloudflare/create-client-email-alias.ts <slug> [--to <email>]',
    '  npx tsx scripts/cloudflare/create-client-email-alias.ts --help',
    '',
    'Contoh:',
    '  npx tsx scripts/cloudflare/create-client-email-alias.ts budi-pratama',
    '  -> cf-budi-pratama@makeitbetter.my.id',
    '',
    `Env: CLOUDFLARE_ACCOUNT_ID + ${EMAIL_ROUTING_TOKEN_ENV} di .env.local.`,
    'Jika hanya ada satu destination Verified, --to tidak perlu diisi.',
  ].join('\n');
}

export function parseClientEmailAliasArgs(
  argv: string[]
): { ok: true; value: ClientEmailAliasArgs } | { ok: false; error: string } {
  let slug = '';
  let to = '';
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (arg === '--to') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return { ok: false, error: 'Argumen --to wajib diikuti alamat email destination.' };
      }
      to = next.trim();
      i += 1;
      continue;
    }
    if (arg.startsWith('-')) {
      return { ok: false, error: `Argumen tidak dikenal: "${arg}".` };
    }
    if (slug) {
      return { ok: false, error: `Argumen posisi berlebih: "${arg}".` };
    }
    slug = arg.trim().toLowerCase();
  }

  if (help) {
    return {
      ok: true,
      value: { slug: '', alias: '', to, help: true },
    };
  }

  if (!slug) {
    return { ok: false, error: 'Slug klien wajib diisi.' };
  }
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug)) {
    return {
      ok: false,
      error: `Slug tidak valid: "${slug}". Gunakan huruf kecil/angka/tanda hubung (maks 63 karakter).`,
    };
  }
  if (to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { ok: false, error: `Alamat --to tidak valid: "${to}".` };
  }

  return {
    ok: true,
    value: {
      slug,
      alias: `cf-${slug}@${CLIENT_ALIAS_DOMAIN}`,
      to: to.toLowerCase(),
      help: false,
    },
  };
}

export function isVerifiedDestination(address: DestinationAddress): boolean {
  if (typeof address.email !== 'string' || !address.email.trim()) return false;
  return (
    address.verified === true ||
    (typeof address.verified === 'string' && address.verified.trim().length > 0)
  );
}

export function selectVerifiedDestination(
  addresses: DestinationAddress[],
  requested?: string
): { ok: true; email: string } | { ok: false; error: string } {
  const verified = addresses.filter(isVerifiedDestination);
  const requestedLower = requested?.trim().toLowerCase() || '';

  if (requestedLower) {
    const match = verified.find(
      (address) => String(address.email).trim().toLowerCase() === requestedLower
    );
    if (match) return { ok: true, email: String(match.email).trim() };

    const existsUnverified = addresses.some(
      (address) =>
        typeof address.email === 'string' &&
        address.email.trim().toLowerCase() === requestedLower
    );
    return {
      ok: false,
      error: existsUnverified
        ? `Destination ${requested} belum Verified. Verifikasi dulu lewat Gmail owner.`
        : `Destination ${requested} tidak ditemukan di Email Routing Addresses.`,
    };
  }

  if (verified.length === 0) {
    return {
      ok: false,
      error:
        'Tidak ada destination address yang Verified. Tambah & verifikasi Gmail owner di Cloudflare Email Routing dulu.',
    };
  }
  if (verified.length > 1) {
    const list = verified
      .map((address) => String(address.email).trim())
      .join(', ');
    return {
      ok: false,
      error: `Ada ${verified.length} destination Verified (${list}). Pilih dengan --to <email>.`,
    };
  }
  return { ok: true, email: String(verified[0].email).trim() };
}

export function findAliasRule(
  rules: EmailRoutingRule[],
  alias: string
): EmailRoutingRule | null {
  const aliasLower = alias.trim().toLowerCase();
  return (
    rules.find(
      (rule) =>
        Array.isArray(rule.matchers) &&
        rule.matchers.some(
          (matcher) =>
            String(matcher.field ?? '').toLowerCase() === 'to' &&
            typeof matcher.value === 'string' &&
            matcher.value.trim().toLowerCase() === aliasLower
        )
    ) || null
  );
}

export function ruleForwardsTo(rule: EmailRoutingRule, destination: string): boolean {
  const destLower = destination.trim().toLowerCase();
  if (!Array.isArray(rule.actions)) return false;
  return rule.actions.some((action) => {
    if (String(action.type ?? '').toLowerCase() !== 'forward') return false;
    const values = Array.isArray(action.value) ? action.value : [action.value];
    return values.some(
      (value) => typeof value === 'string' && value.trim().toLowerCase() === destLower
    );
  });
}

const CF_LIST_PER_PAGE = 50;
const CF_LIST_MAX_PAGES = 40;

async function listCloudflarePages<T>(
  api: CfApi,
  token: string,
  path: string,
  context: string
): Promise<{ ok: true; items: T[] } | { ok: false; message: string }> {
  const items: T[] = [];
  const separator = path.includes('?') ? '&' : '?';

  for (let page = 1; page <= CF_LIST_MAX_PAGES; page += 1) {
    const res = await api(`${path}${separator}page=${page}&per_page=${CF_LIST_PER_PAGE}`, token);
    if (!res.ok) return { ok: false, message: describeCfError(res, context) };

    const batch = Array.isArray(res.data?.result) ? (res.data.result as T[]) : [];
    items.push(...batch);

    const totalPages = Number(res.data?.result_info?.total_pages);
    if (Number.isFinite(totalPages) && totalPages > 0) {
      if (page >= totalPages) break;
    } else if (batch.length < CF_LIST_PER_PAGE) {
      break;
    }
  }

  return { ok: true, items };
}

export function describeCfError(res: CfApiResult, context: string): string {
  const detail = (res.data?.errors || [])
    .map((error) => [error.code ? `[${error.code}]` : '', error.message || ''].join(' ').trim())
    .filter(Boolean)
    .join('; ');
  if (res.status === 403) {
    return (
      `${context} ditolak Cloudflare (HTTP 403). ` +
      `Pastikan ${EMAIL_ROUTING_TOKEN_ENV} punya izin Account > Email Routing Addresses: Read, ` +
      `Zone > Email Routing Rules: Edit, dan Zone > Zone: Read.` +
      (detail ? ` Detail: ${detail}` : '')
    );
  }
  return `${context} gagal (HTTP ${res.status})${detail ? `: ${detail}` : ''}`;
}

export async function createClientEmailAlias(
  args: ClientEmailAliasArgs,
  options: { api?: CfApi; env?: NodeJS.ProcessEnv } = {}
): Promise<AliasResult> {
  const api = options.api || cfApi;
  const env = options.env || process.env;
  const token = env[EMAIL_ROUTING_TOKEN_ENV]?.trim() || '';
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';

  if (!token) {
    return {
      ok: false,
      message: `${EMAIL_ROUTING_TOKEN_ENV} belum diisi di .env.local. Lihat --help untuk izin token yang dibutuhkan.`,
    };
  }

  const zonesRes = await api(
    `/zones?name=${encodeURIComponent(CLIENT_ALIAS_DOMAIN)}`,
    token
  );
  if (!zonesRes.ok) return { ok: false, message: describeCfError(zonesRes, 'Baca zona') };

  const zones = Array.isArray(zonesRes.data?.result)
    ? (zonesRes.data.result as Array<{ id?: unknown; name?: unknown; account?: { id?: unknown } }>)
    : [];
  const zone = zones.find(
    (item) => String(item.name ?? '').toLowerCase() === CLIENT_ALIAS_DOMAIN
  );
  const zoneId = typeof zone?.id === 'string' ? zone.id.trim() : '';
  if (!zoneId) {
    return { ok: false, message: `Zona ${CLIENT_ALIAS_DOMAIN} tidak ditemukan.` };
  }
  const resolvedAccountId = accountId || String(zone?.account?.id ?? '').trim();
  if (!resolvedAccountId) {
    return {
      ok: false,
      message: 'CLOUDFLARE_ACCOUNT_ID kosong dan account id zona tidak terbaca.',
    };
  }

  const addressesRes = await listCloudflarePages<DestinationAddress>(
    api,
    token,
    `/accounts/${resolvedAccountId}/email/routing/addresses`,
    'Baca destination addresses'
  );
  if (!addressesRes.ok) return { ok: false, message: addressesRes.message };
  const destination = selectVerifiedDestination(addressesRes.items, args.to);
  if (!destination.ok) return { ok: false, message: destination.error };

  const rulesRes = await listCloudflarePages<EmailRoutingRule>(
    api,
    token,
    `/zones/${zoneId}/email/routing/rules`,
    'Baca routing rules'
  );
  if (!rulesRes.ok) return { ok: false, message: rulesRes.message };
  const rules = rulesRes.items;

  const existing = findAliasRule(rules, args.alias);
  if (existing) {
    const existingId = typeof existing.id === 'string' ? existing.id : '(tanpa id)';
    if (existing.enabled === false) {
      return {
        ok: false,
        message: `Alias ${args.alias} sudah ada tetapi nonaktif (rule ${existingId}). Aktifkan di dashboard Cloudflare atau hapus lalu jalankan ulang.`,
      };
    }
    if (!ruleForwardsTo(existing, destination.email)) {
      return {
        ok: false,
        message: `Alias ${args.alias} sudah ada (rule ${existingId}) tetapi tidak forward ke ${destination.email}. Perbarui/hapus aturan itu di dashboard Cloudflare dulu.`,
      };
    }
    return {
      ok: true,
      alias: args.alias,
      destination: destination.email,
      created: false,
      message: `Alias ${args.alias} sudah ada dan forward ke ${destination.email} (rule ${existingId}). Tidak ada perubahan.`,
    };
  }

  const createRes = await api(`/zones/${zoneId}/email/routing/rules`, token, {
    method: 'POST',
    body: JSON.stringify({
      name: `Alias klien ${args.slug}`,
      enabled: true,
      matchers: [{ type: 'literal', field: 'to', value: args.alias }],
      actions: [{ type: 'forward', value: [destination.email] }],
    }),
  });
  if (!createRes.ok) {
    return { ok: false, message: describeCfError(createRes, 'Buat routing rule') };
  }

  const createdRule = createRes.data?.result as EmailRoutingRule | undefined;
  const ruleId = typeof createdRule?.id === 'string' ? createdRule.id : '';
  return {
    ok: true,
    alias: args.alias,
    destination: destination.email,
    created: true,
    message:
      `Alias dibuat: ${args.alias} -> ${destination.email}` +
      (ruleId ? ` (rule ${ruleId}).` : '.'),
  };
}

async function main(): Promise<void> {
  loadProductEnv();
  const parsed = parseClientEmailAliasArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(parsed.error);
    console.error('');
    console.error(usage());
    process.exit(1);
  }
  if (parsed.value.help) {
    console.log(usage());
    return;
  }

  const result = await createClientEmailAlias(parsed.value);
  if (!result.ok) {
    console.error(`Gagal: ${result.message}`);
    process.exit(1);
  }
  console.log(`OK: ${result.message}`);
}

const isDirectRun =
  !process.env.VITEST &&
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).endsWith('create-client-email-alias.ts');

if (isDirectRun) {
  main().catch((err) => {
    console.error(`Gagal: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
