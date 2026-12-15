/**
 * Helper bersama Cloudflare API, validasi onboarding, dan Deferred R2.
 * Dipakai oleh `server.ts`, `cloud-manager.ts`, dan `r2-finalize.ts` tanpa
 * memicu `server.listen()`.
 */
import crypto from 'crypto';
import type { CfApiResult } from './custom-domain';
import { isSafeCustomerSlug } from './client-deploy';
import { isKnownTemplateKey, TEMPLATES } from './template-purchase';

export type D1QueryFn = (
  sql: string,
  params?: Array<string | number | null>
) => Promise<Array<Record<string, unknown>>>;

/**
 * Panggil Cloudflare API v4 dengan parsing JSON aman (tidak melempar
 * SyntaxError saat gateway membalas HTML non-JSON).
 */
export async function cfApi(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<CfApiResult> {
  const res = await fetch(`https://api.cloudflare.com/client/v4${url}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const parsed = (await res.json().catch(() => null)) as {
    success?: boolean;
    errors?: Array<{ message: string; code?: number }>;
    result?: unknown;
  } | null;

  if (!parsed) {
    if (res.status === 204 && res.ok) {
      return { ok: true, status: res.status, data: { success: true } };
    }
    return {
      ok: false,
      status: res.status,
      data: {
        success: false,
        errors: [{ message: `Respons API Cloudflare bukan JSON (HTTP ${res.status})` }],
      },
    };
  }

  return { ok: Boolean(res.ok && parsed.success), status: res.status, data: parsed };
}

/** Jalankan satu statement D1 dengan binding parameter (`?`). */
export async function d1Query(
  accountId: string,
  apiToken: string,
  databaseId: string,
  sql: string,
  params: Array<string | number | null> = []
): Promise<Array<Record<string, unknown>>> {
  const res = await cfApi(`/accounts/${accountId}/d1/database/${databaseId}/query`, apiToken, {
    method: 'POST',
    body: JSON.stringify({ sql, params }),
  });

  const statements = Array.isArray(res.data?.result)
    ? (res.data.result as Array<{
        success?: boolean;
        error?: string;
        results?: Array<Record<string, unknown>>;
      }>)
    : [];
  const first = statements[0];
  const statementError = first && first.success === false ? first.error || '' : '';
  const topError = res.data?.errors?.map((e) => e.message).filter(Boolean).join('; ') || '';

  if (!res.ok || statementError || topError) {
    throw new Error(`Query D1 gagal: ${statementError || topError || `HTTP ${res.status}`}`);
  }

  return Array.isArray(first?.results) ? first.results : [];
}

/**
 * Pilih UUID D1 dengan exact match `name === dbName`.
 * Endpoint `GET /d1/database?name=...` Cloudflare melakukan pencarian substring,
 * sehingga mengambil `result[0]` berisiko mengikat klien ke DB milik klien lain.
 */
export function pickExactD1DatabaseUuid(result: unknown, dbName: string): string {
  if (!Array.isArray(result) || !dbName) return '';
  const match = (result as Array<{ name?: unknown; uuid?: unknown }>).find(
    (d) => d && d.name === dbName && typeof d.uuid === 'string' && d.uuid.trim().length > 0
  );
  return match && typeof match.uuid === 'string' ? match.uuid.trim() : '';
}

/** Normalisasi nomor WhatsApp ke digit internasional (awalan `0` → `62`). */
export function normalizeWhatsappDigits(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

/** Ekstrak nomor WA dari JSON `platform_settings.owner_whatsapp` (`{ number }`). */
export function parseOwnerWhatsappSetting(rawJson: unknown): string {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return '';
  try {
    const parsed = JSON.parse(rawJson) as { number?: unknown };
    return normalizeWhatsappDigits(parsed?.number);
  } catch {
    return '';
  }
}

export interface ValidatedOnboardInput {
  clientName: string;
  clientSlug: string;
  templateKey: 'os-desktop' | 'infinite-canvas' | 'spatial-gallery' | 'leafthrough';
  accountId: string;
  apiToken: string;
  adminEmail: string;
  adminPassword: string;
}

/**
 * Validasi seluruh input provisioning di awal sebelum menyentuh Cloudflare API.
 * Mendukung keempat template resmi termasuk `leafthrough`.
 */
export function validateOnboardInput(
  raw: {
    clientName?: unknown;
    clientSlug?: unknown;
    templateKey?: unknown;
    accountId?: unknown;
    apiToken?: unknown;
    adminEmail?: unknown;
    adminPassword?: unknown;
  },
  options: { allowAutoSlugFromName?: boolean } = {}
): ValidatedOnboardInput {
  const clientName = typeof raw.clientName === 'string' ? raw.clientName.trim() : '';
  const adminEmail = typeof raw.adminEmail === 'string' ? raw.adminEmail.trim() : '';
  const accountId = typeof raw.accountId === 'string' ? raw.accountId.trim() : '';
  const apiToken = typeof raw.apiToken === 'string' ? raw.apiToken.trim() : '';
  const adminPassword = typeof raw.adminPassword === 'string' ? raw.adminPassword.trim() : '';

  if (!clientName || !adminEmail || !accountId || !apiToken) {
    throw new Error(
      'Parameter tidak lengkap! Wajib mengisi: Nama Klien, Email Klien, Cloudflare Account ID, dan Cloudflare API Token.'
    );
  }

  let clientSlug = typeof raw.clientSlug === 'string' ? raw.clientSlug.trim().toLowerCase() : '';
  if (!clientSlug && options.allowAutoSlugFromName) {
    clientSlug = clientName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  if (!isSafeCustomerSlug(clientSlug) || clientSlug !== clientSlug.toLowerCase()) {
    throw new Error(
      `Slug klien tidak valid: "${clientSlug || '(kosong)'}". Gunakan huruf kecil, angka, dan tanda hubung (contoh: budi-pratama).`
    );
  }

  const templateKeyRaw =
    typeof raw.templateKey === 'string' && raw.templateKey.trim()
      ? raw.templateKey.trim()
      : 'os-desktop';
  if (!isKnownTemplateKey(templateKeyRaw)) {
    throw new Error(
      `Template "${templateKeyRaw}" tidak dikenal. Key valid: ${TEMPLATES.map((t) => t.id).join(', ')}.`
    );
  }

  return {
    clientName,
    clientSlug,
    templateKey: templateKeyRaw as ValidatedOnboardInput['templateKey'],
    accountId,
    apiToken,
    adminEmail,
    adminPassword,
  };
}

/**
 * Seed pengaturan wizard Deferred R2 + `owner_whatsapp` ke D1 klien dan
 * verifikasi baca balik sebelum melanjutkan.
 */
export async function seedDeferredR2Settings(input: {
  siteId: string;
  query: D1QueryFn;
  ownerWhatsapp: string;
  wizardToken?: string;
  seededAt?: string;
}): Promise<{ wizardToken: string; seededAt: string }> {
  const wizardToken = input.wizardToken || crypto.randomBytes(32).toString('hex');
  const wizardHash = crypto.createHash('sha256').update(wizardToken).digest('hex');
  const seededAt = input.seededAt || new Date().toISOString();

  const upsertSettingSql = `
    INSERT INTO site_settings (id, site_id, setting_key, setting_value, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(site_id, setting_key)
    DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at;
  `;

  const wizardSettings: Array<[string, string]> = [
    ['media_pending', JSON.stringify(true)],
    ['wizard_token_hash', JSON.stringify(wizardHash)],
    ['wizard_token_created_at', JSON.stringify(seededAt)],
  ];
  for (const [key, value] of wizardSettings) {
    await input.query(upsertSettingSql, [
      `setting_${input.siteId}_${key}`,
      input.siteId,
      key,
      value,
      seededAt,
    ]);
  }

  const pendingRows = (await input.query(
    `SELECT setting_key, setting_value FROM site_settings
     WHERE site_id = ? AND setting_key IN ('media_pending', 'wizard_token_hash', 'wizard_token_created_at')`,
    [input.siteId]
  )) as Array<{ setting_key: string; setting_value: string }>;

  const byKey = new Map<string, unknown>();
  for (const row of pendingRows) {
    try {
      byKey.set(row.setting_key, JSON.parse(row.setting_value));
    } catch {
      throw new Error(`Verifikasi STEP 4d gagal — ${row.setting_key} bukan JSON valid.`);
    }
  }
  if (
    byKey.get('media_pending') !== true ||
    typeof byKey.get('wizard_token_hash') !== 'string' ||
    !byKey.get('wizard_token_hash') ||
    typeof byKey.get('wizard_token_created_at') !== 'string' ||
    !byKey.get('wizard_token_created_at')
  ) {
    throw new Error('Verifikasi STEP 4d gagal — pengaturan wizard R2 belum lengkap.');
  }

  if (input.ownerWhatsapp) {
    await input.query(
      `INSERT INTO platform_settings (key, value, updated_at)
       VALUES ('owner_whatsapp', ?, ?)
       ON CONFLICT(key)
       DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
      [JSON.stringify({ number: input.ownerWhatsapp, updatedAt: seededAt }), seededAt]
    );
  }

  return { wizardToken, seededAt };
}
