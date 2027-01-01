/**
 * Layanan deploy klien (Opsi A: Brankas R2 Terenkripsi + GitHub Actions + Tiket Sekali Pakai).
 *
 * Semua query D1 memakai parameter `?`. Rahasia klien (API Token, password)
 * hanya disimpan terenkripsi AES-256-GCM di R2 privat (`client-vault/<slug>.enc`),
 * tidak pernah masuk log, URL, atau pesan Telegram.
 */
import crypto from 'node:crypto';
import { queryD1 } from '@/lib/cloudflareD1';
import { CLIENT_DEPLOY_JOBS_SCHEMA_STATEMENTS } from '@/lib/d1-schema';
import { db } from '@/lib/database';
import { hashPasswordScrypt } from '@/lib/auth';
import {
  assertValidVaultSlug,
  buildVaultObjectKey,
  decryptClientVault,
  encryptClientVault,
  readClientVaultFromR2,
  writeClientVaultToR2,
  type ClientVaultRecord,
} from '@/lib/security/clientVault';

const CF_API = 'https://api.cloudflare.com/client/v4';
const CF_ACCOUNT_ID_RE = /^[a-f0-9]{32}$/i;
const DEPLOY_TOKEN_TTL_MS = 30 * 60 * 1000;
const HANDOVER_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type DeployJobStatus = 'pending_token' | 'dispatched' | 'building' | 'online' | 'failed';

export interface ClientDeployJobRow {
  order_id: string;
  slug: string;
  cf_account_id: string | null;
  status: DeployJobStatus;
  stage: string | null;
  token_hash: string | null;
  token_expires_at: string | null;
  handover_token_hash: string | null;
  handover_expires_at: string | null;
  handover_viewed_at: string | null;
  site_url: string | null;
  commit_sha: string | null;
  app_version: string | null;
  r2_pending: number;
  last_error: string | null;
  telegram_chat_id: string | null;
  telegram_message_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface OrderBrief {
  id: string;
  desired_slug: string;
  buyer_name: string;
  buyer_email: string;
  buyer_whatsapp: string;
  template_id: string | null;
  status: string;
}

export interface PermissionCheckItem {
  key: 'account_settings' | 'd1' | 'workers' | 'kv' | 'r2';
  label: string;
  ok: boolean;
  note: string;
}

let tableReady = false;

export async function ensureClientDeployTable(): Promise<void> {
  if (tableReady) return;
  for (const sql of CLIENT_DEPLOY_JOBS_SCHEMA_STATEMENTS) {
    await queryD1(sql);
  }
  tableReady = true;
}

export function resetClientDeployTableCacheForTest(): void {
  tableReady = false;
}

export function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function verifyOwnerPin(pin: string): Promise<boolean> {
  const clean = pin.trim();
  if (!/^\d{4}$/.test(clean)) return false;

  const fallback = process.env.ADMIN_PIN?.trim() || '';
  const salt = process.env.PASSWORD_SALT?.trim() || '';
  try {
    const snap = await db.ref('settings/adminPin').once('value');
    const dbHash = snap.val();
    if (dbHash && typeof dbHash === 'string' && salt) {
      return timingSafeEqualStr(hashPasswordScrypt(clean, salt), dbHash);
    }
  } catch {
    // fallback ke env ADMIN_PIN
  }
  return /^\d{4}$/.test(fallback) && timingSafeEqualStr(clean, fallback);
}

export function verifyDeployCallbackSecret(headerValue: string | null): boolean {
  const expected = process.env.DEPLOY_CALLBACK_SECRET?.trim() || '';
  if (!expected || !headerValue) return false;
  return timingSafeEqualStr(headerValue.trim(), expected);
}

export async function createDeployTicket(params: {
  orderId: string;
  slug: string;
  telegramChatId?: string | null;
  telegramMessageId?: number | null;
}): Promise<{ token: string; expiresAt: string }> {
  await ensureClientDeployTable();
  const slug = assertValidVaultSlug(params.slug);
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + DEPLOY_TOKEN_TTL_MS).toISOString();

  await queryD1(
    `INSERT INTO client_deploy_jobs
       (order_id, slug, status, stage, token_hash, token_expires_at, telegram_chat_id, telegram_message_id, created_at, updated_at)
     VALUES (?, ?, 'pending_token', 'Menunggu token Cloudflare', ?, ?, ?, ?, ?, ?)
     ON CONFLICT(order_id) DO UPDATE SET
       slug = excluded.slug,
       token_hash = excluded.token_hash,
       token_expires_at = excluded.token_expires_at,
       telegram_chat_id = COALESCE(excluded.telegram_chat_id, client_deploy_jobs.telegram_chat_id),
       telegram_message_id = COALESCE(excluded.telegram_message_id, client_deploy_jobs.telegram_message_id),
       updated_at = excluded.updated_at`,
    [
      params.orderId,
      slug,
      tokenHash,
      expiresAt,
      params.telegramChatId ?? null,
      params.telegramMessageId ?? null,
      now,
      now,
    ]
  );

  return { token: rawToken, expiresAt };
}

export async function createHandoverTicket(orderId: string): Promise<{ token: string; expiresAt: string }> {
  await ensureClientDeployTable();
  const rawToken = crypto.randomBytes(24).toString('hex');
  const hash = sha256Hex(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + HANDOVER_TOKEN_TTL_MS).toISOString();

  await queryD1(
    `UPDATE client_deploy_jobs
       SET handover_token_hash = ?, handover_expires_at = ?, handover_viewed_at = NULL, updated_at = ?
     WHERE order_id = ?`,
    [hash, expiresAt, now, orderId]
  );

  return { token: rawToken, expiresAt };
}

export async function findDeployTicketByToken(rawToken: string): Promise<{
  job: ClientDeployJobRow;
  order: OrderBrief | null;
} | null> {
  const token = rawToken.trim();
  if (!token || token.length < 16) return null;
  await ensureClientDeployTable();

  const rows = await queryD1<ClientDeployJobRow>(
    `SELECT * FROM client_deploy_jobs WHERE token_hash = ? LIMIT 1`,
    [sha256Hex(token)]
  );
  const job = rows[0];
  if (!job) return null;
  if (!job.token_expires_at || Date.parse(job.token_expires_at) <= Date.now()) return null;

  const orders = await queryD1<OrderBrief>(
    `SELECT id, desired_slug, buyer_name, buyer_email, buyer_whatsapp, template_id, status
     FROM orders WHERE id = ? LIMIT 1`,
    [job.order_id]
  );
  return { job, order: orders[0] ?? null };
}

export async function findHandoverByToken(rawToken: string): Promise<{
  job: ClientDeployJobRow;
  order: OrderBrief | null;
} | null> {
  const token = rawToken.trim();
  if (!token || token.length < 16) return null;
  await ensureClientDeployTable();

  const rows = await queryD1<ClientDeployJobRow>(
    `SELECT * FROM client_deploy_jobs WHERE handover_token_hash = ? LIMIT 1`,
    [sha256Hex(token)]
  );
  const job = rows[0];
  if (!job) return null;
  if (!job.handover_expires_at || Date.parse(job.handover_expires_at) <= Date.now()) return null;

  const orders = await queryD1<OrderBrief>(
    `SELECT id, desired_slug, buyer_name, buyer_email, buyer_whatsapp, template_id, status
     FROM orders WHERE id = ? LIMIT 1`,
    [job.order_id]
  );
  return { job, order: orders[0] ?? null };
}

/** Pagar Human Error #1 & #2: tolak Account ID owner & Account ID duplikat milik klien lain. */
export async function checkAccountIdSafety(
  accountId: string,
  slug: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleanId = accountId.trim().toLowerCase();
  if (!CF_ACCOUNT_ID_RE.test(cleanId)) {
    return { ok: false, error: 'Account ID Cloudflare harus 32 karakter heksadesimal.' };
  }

  const ownerIds = [
    process.env.OWNER_CLOUDFLARE_ACCOUNT_ID?.trim().toLowerCase(),
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim().toLowerCase(),
  ].filter(Boolean);
  if (ownerIds.includes(cleanId)) {
    return {
      ok: false,
      error: 'DITOLAK: Account ID ini milik akun produksi OWNER. Gunakan akun Cloudflare khusus klien.',
    };
  }

  await ensureClientDeployTable();
  const existing = await queryD1<{ slug: string; order_id: string }>(
    `SELECT slug, order_id FROM client_deploy_jobs WHERE LOWER(cf_account_id) = ? AND slug != ? LIMIT 1`,
    [cleanId, slug]
  );
  if (existing[0]) {
    return {
      ok: false,
      error: `DITOLAK: Account ID ini sudah dipakai klien "${existing[0].slug}". Satu akun Cloudflare hanya untuk satu klien.`,
    };
  }

  return { ok: true };
}

interface CfEnvelope {
  success?: boolean;
  errors?: Array<{ code?: number; message?: string }>;
}

async function probeCf(
  path: string,
  apiToken: string
): Promise<{ status: number; body: CfEnvelope | null }> {
  try {
    const res = await fetch(`${CF_API}${path}`, {
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    const body = (await res.json().catch(() => null)) as CfEnvelope | null;
    return { status: res.status, body };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'jaringan gagal';
    return { status: 0, body: { success: false, errors: [{ message: msg }] } };
  }
}

/**
 * Pre-flight cek nyata 5 izin wajib API Token Cloudflare klien.
 * Khusus R2: kode 10042 (R2 belum diaktifkan klien) diterima sebagai valid;
 * 401/403 tetap ditolak karena izin Workers R2 Storage belum dicentang.
 */
export async function verifyCloudflareClientToken(
  accountId: string,
  apiToken: string
): Promise<{ ok: boolean; checks: PermissionCheckItem[] }> {
  const id = accountId.trim();
  const token = apiToken.trim();
  if (!token || token.length < 20) {
    return {
      ok: false,
      checks: [
        {
          key: 'account_settings',
          label: 'Account Settings: Read',
          ok: false,
          note: 'API Token terlalu pendek atau kosong.',
        },
      ],
    };
  }

  const [acct, d1, workers, kv, r2] = await Promise.all([
    probeCf(`/accounts/${id}`, token),
    probeCf(`/accounts/${id}/d1/database?per_page=1`, token),
    probeCf(`/accounts/${id}/workers/scripts`, token),
    probeCf(`/accounts/${id}/storage/kv/namespaces?per_page=1`, token),
    probeCf(`/accounts/${id}/r2/buckets`, token),
  ]);

  const evalSimple = (
    key: PermissionCheckItem['key'],
    label: string,
    r: { status: number; body: CfEnvelope | null }
  ): PermissionCheckItem => {
    if (r.status === 200 && r.body?.success !== false) {
      return { key, label, ok: true, note: 'Izin aktif' };
    }
    const errMsg = r.body?.errors?.[0]?.message || `HTTP ${r.status || 'timeout'}`;
    return { key, label, ok: false, note: errMsg };
  };

  const r2Codes = (r2.body?.errors ?? []).map((e) => e.code);
  const r2DeferredOk = r2Codes.includes(10042);
  const r2Check: PermissionCheckItem =
    (r2.status === 200 && r2.body?.success !== false)
      ? { key: 'r2', label: 'Workers R2 Storage: Edit', ok: true, note: 'Izin aktif (R2 sudah aktif)' }
      : r2DeferredOk
        ? {
            key: 'r2',
            label: 'Workers R2 Storage: Edit',
            ok: true,
            note: 'Izin aktif (mode Deferred R2 — aktivasi nanti oleh klien)',
          }
        : {
            key: 'r2',
            label: 'Workers R2 Storage: Edit',
            ok: false,
            note: r2.body?.errors?.[0]?.message || `HTTP ${r2.status || 'timeout'}`,
          };

  const checks: PermissionCheckItem[] = [
    evalSimple('account_settings', 'Account Settings: Read', acct),
    evalSimple('d1', 'D1: Edit', d1),
    evalSimple('workers', 'Workers Scripts: Edit', workers),
    evalSimple('kv', 'Workers KV Storage: Edit', kv),
    r2Check,
  ];

  return { ok: checks.every((c) => c.ok), checks };
}

interface RuntimeR2Bucket {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, value: string, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
}

async function getOwnerR2Binding(): Promise<RuntimeR2Bucket | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx.env as unknown as Record<string, unknown>;
    const name = process.env.CLOUDFLARE_R2_BINDING || 'MEDIA_BUCKET';
    const bucket = (env[name] || env.MEDIA_BUCKET || env.R2) as RuntimeR2Bucket | undefined;
    return bucket && typeof bucket.put === 'function' ? bucket : null;
  } catch {
    return null;
  }
}

function getOwnerR2RestConfig() {
  const masterKey = process.env.CLIENT_VAULT_MASTER_KEY?.trim() || '';
  if (!masterKey) {
    throw new Error('CLIENT_VAULT_MASTER_KEY belum diatur di server owner.');
  }
  const accountId =
    process.env.OWNER_CLOUDFLARE_ACCOUNT_ID?.trim() ||
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
    '';
  const bucketName =
    process.env.OWNER_CLOUDFLARE_R2_BUCKET?.trim() ||
    process.env.CLOUDFLARE_R2_BUCKET?.trim() ||
    '';
  const apiToken =
    process.env.OWNER_CLOUDFLARE_R2_API_TOKEN?.trim() ||
    process.env.OWNER_CLOUDFLARE_D1_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_D1_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_API_TOKEN?.trim() ||
    '';
  return { accountId, bucketName, apiToken, masterKey };
}

export async function readClientVaultOnServer(slug: string): Promise<ClientVaultRecord | null> {
  const safeSlug = assertValidVaultSlug(slug);
  const cfg = getOwnerR2RestConfig();
  const binding = await getOwnerR2Binding();
  if (binding) {
    const obj = await binding.get(buildVaultObjectKey(safeSlug));
    if (!obj) return null;
    return decryptClientVault(safeSlug, await obj.text(), cfg.masterKey);
  }
  return readClientVaultFromR2(cfg, safeSlug);
}

export async function writeClientVaultOnServer(
  slug: string,
  configEnv: Record<string, string>
): Promise<void> {
  const safeSlug = assertValidVaultSlug(slug);
  const cfg = getOwnerR2RestConfig();
  const payload = await encryptClientVault(
    safeSlug,
    { slug: safeSlug, configEnv, updatedAt: new Date().toISOString() },
    cfg.masterKey
  );
  const binding = await getOwnerR2Binding();
  if (binding) {
    await binding.put(buildVaultObjectKey(safeSlug), payload, {
      httpMetadata: { contentType: 'application/json' },
    });
    return;
  }
  await writeClientVaultToR2(cfg, safeSlug, configEnv);
}

export async function triggerGithubDeployWorkflow(params: {
  actionType: 'onboard_client' | 'update_template' | 'custom_domain' | 'detach_domain';
  slug: string;
  orderId?: string;
  clientName?: string;
  templateKey?: string;
  adminEmail?: string;
  customDomain?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const repo = process.env.GITHUB_DEPLOY_REPO?.trim() || '';
  const token = process.env.GITHUB_DEPLOY_TOKEN?.trim() || '';
  const ref = process.env.GITHUB_DEPLOY_REF?.trim() || 'main';
  if (!repo || !token) {
    return {
      ok: false,
      error: 'GITHUB_DEPLOY_REPO / GITHUB_DEPLOY_TOKEN belum diatur di server owner.',
    };
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/pengelola-klien.yml/dispatches`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'makeitbetter-deploy-dispatcher',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref,
        inputs: {
          action_type: params.actionType,
          client_slug: params.slug,
          order_id: params.orderId || '',
          client_name: params.clientName || '',
          template_key: params.templateKey || '',
          admin_email: params.adminEmail || '',
          custom_domain: params.customDomain || '',
          update_target: 'selected_client',
        },
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  if (res.status === 204 || res.ok) return { ok: true };
  const detail = await res.text().catch(() => '');
  return {
    ok: false,
    error: `GitHub Actions menolak dispatch (HTTP ${res.status}): ${detail.slice(0, 180)}`,
  };
}

async function notifyTelegramJobUpdate(params: {
  chatId: string;
  messageId: number | null;
  text: string;
  handoverUrl?: string;
  orderId?: string;
  status?: 'building' | 'online' | 'failed';
  r2Pending?: boolean;
}): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token || !params.chatId) return;

  const keyboard: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  if (params.handoverUrl) {
    keyboard.push([{ text: '🔐 Buka Serah Terima Aman (PIN)', url: params.handoverUrl }]);
  }
  if (params.status === 'online' && params.r2Pending && params.orderId) {
    keyboard.push([
      { text: '📦 Selesaikan Setup R2', callback_data: `deploy_r2_finish_${params.orderId}` },
    ]);
  }
  if (params.status === 'failed' && params.orderId) {
    keyboard.push([
      { text: '🔁 Coba Deploy Ulang', callback_data: `deploy_ticket_${params.orderId}` },
    ]);
  }
  const replyMarkup = keyboard.length > 0 ? { inline_keyboard: keyboard } : undefined;

  if (params.messageId) {
    const editRes = await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: params.chatId,
        message_id: params.messageId,
        text: params.text,
        disable_web_page_preview: true,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (editRes?.ok) return;
  }

  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: params.chatId,
      text: params.text,
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
    signal: AbortSignal.timeout(10000),
  }).catch(() => {});
}

export async function recordDeployCallback(input: {
  slug: string;
  orderId?: string;
  status: 'building' | 'online' | 'failed';
  stage?: string;
  siteUrl?: string;
  commitSha?: string;
  appVersion?: string;
  r2Pending?: boolean;
  error?: string;
  siteOrigin?: string;
}): Promise<{ ok: boolean; handoverUrl?: string }> {
  await ensureClientDeployTable();
  const safeSlug = assertValidVaultSlug(input.slug);
  const rows = input.orderId
    ? await queryD1<ClientDeployJobRow>(
        `SELECT * FROM client_deploy_jobs WHERE order_id = ? LIMIT 1`,
        [input.orderId]
      )
    : await queryD1<ClientDeployJobRow>(
        `SELECT * FROM client_deploy_jobs WHERE slug = ? LIMIT 1`,
        [safeSlug]
      );
  const job = rows[0];
  if (!job) return { ok: false };

  const now = new Date().toISOString();
  const cleanErr = input.error ? input.error.slice(0, 500) : null;
  await queryD1(
    `UPDATE client_deploy_jobs
       SET status = ?,
           stage = COALESCE(?, stage),
           site_url = COALESCE(?, site_url),
           commit_sha = COALESCE(?, commit_sha),
           app_version = COALESCE(?, app_version),
           r2_pending = COALESCE(?, r2_pending),
           last_error = ?,
           updated_at = ?
     WHERE order_id = ?`,
    [
      input.status,
      input.stage ?? null,
      input.siteUrl ?? null,
      input.commitSha ?? null,
      input.appVersion ?? null,
      input.r2Pending === undefined ? null : input.r2Pending ? 1 : 0,
      cleanErr,
      now,
      job.order_id,
    ]
  );

  let handoverUrl: string | undefined;
  if (input.status === 'online') {
    await queryD1(
      `UPDATE orders
         SET site_url = COALESCE(?, site_url),
             provisioned_at = COALESCE(provisioned_at, ?),
             updated_at = ?
       WHERE id = ?`,
      [input.siteUrl ?? null, now, now, job.order_id]
    );
    const ticket = await createHandoverTicket(job.order_id);
    const origin = (
      input.siteOrigin ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      'https://makeitbetter.my.id'
    ).replace(/\/$/, '');
    handoverUrl = `${origin}/deploy-klien/serah-terima?t=${encodeURIComponent(ticket.token)}`;
  }

  if (job.telegram_chat_id) {
    const ver = [input.appVersion, input.commitSha?.slice(0, 7)].filter(Boolean).join(' · ');
    const lines =
      input.status === 'online'
        ? [
            `Deploy SELESAI: ${safeSlug}`,
            `Order: ${job.order_id}`,
            input.siteUrl ? `Situs: ${input.siteUrl}` : '',
            ver ? `Versi: ${ver}` : '',
            input.r2Pending
              ? 'Status Media: Menunggu aktivasi R2 klien (tautan ada di halaman serah terima).'
              : 'Status Media: R2 aktif.',
            'Buka tombol di bawah (PIN Owner) untuk salin pesan serah terima ke WhatsApp klien.',
          ]
        : input.status === 'failed'
          ? [
              `Deploy GAGAL: ${safeSlug}`,
              `Order: ${job.order_id}`,
              `Kendala: ${cleanErr || 'Build di GitHub Actions gagal. Cek tab Actions.'}`,
            ]
          : [
              `Deploy BERJALAN: ${safeSlug}`,
              `Order: ${job.order_id}`,
              `Tahap: ${input.stage || 'Membangun & mengirim Worker klien...'}`,
            ];

    await notifyTelegramJobUpdate({
      chatId: job.telegram_chat_id,
      messageId: job.telegram_message_id,
      text: lines.filter(Boolean).join('\n'),
      handoverUrl,
      orderId: job.order_id,
      status: input.status,
      r2Pending: input.r2Pending,
    });
  }

  return { ok: true, handoverUrl };
}

export function buildHandoverMessage(params: {
  buyerName: string;
  siteUrl: string;
  adminEmail: string;
  adminPassword: string;
  r2Pending: boolean;
  wizardToken?: string;
  cfAccountEmail?: string;
  cfAccountPassword?: string;
}): string {
  const baseUrl = params.siteUrl.replace(/\/$/, '');
  const lines = [
    `Halo Kak ${params.buyerName || 'Klien'}, website portofolio Kakak sudah online.`,
    '',
    `Alamat situs: ${baseUrl}`,
    `Dashboard editor: ${baseUrl}/workspace/login`,
    `Email login: ${params.adminEmail}`,
    `Password awal: ${params.adminPassword}`,
    '(Disarankan ganti password setelah login pertama.)',
  ];
  if (params.r2Pending && params.wizardToken) {
    lines.push(
      '',
      'Langkah terakhir (aktifkan penyimpanan foto/video gratis Cloudflare R2):',
      `${baseUrl}/?onboard=${encodeURIComponent(params.wizardToken)}`
    );
  }
  if (params.cfAccountEmail) {
    lines.push(
      '',
      'Info akun Cloudflare milik Kakak:',
      `Email akun: ${params.cfAccountEmail}`,
      ...(params.cfAccountPassword ? [`Password sementara: ${params.cfAccountPassword}`] : []),
      '(Jika login Cloudflare meminta kode verifikasi email/OTP, kabari saya supaya kodenya langsung saya teruskan.)'
    );
  }
  return lines.join('\n');
}
