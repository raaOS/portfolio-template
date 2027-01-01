/**
 * Alur Bot Telegram untuk deploy klien terpusat (Opsi A — Tahap 3).
 *
 * Prinsip kunci:
 * - Nol input teks di chat (tidak menyentuh `telegram_admin_state` 1-slot):
 *   2+ pesanan bersamaan berjalan mandiri via kartu per `orderId`.
 * - Tautan daftar akun CF tampil terpisah dari tautan token sekali pakai.
 * - Order tes (`is_test = 1`) dan order non-activated selalu ditolak.
 */
import { queryD1 } from '@/lib/cloudflareD1';
import { escapeTelegramHtml } from '@/lib/services/orderService';
import {
  createDeployTicket,
  createHandoverTicket,
  ensureClientDeployTable,
  triggerGithubDeployWorkflow,
  type ClientDeployJobRow,
} from '@/lib/services/clientDeployService';

const CF_API = 'https://api.cloudflare.com/client/v4';
const ALIAS_DOMAIN = 'makeitbetter.my.id';
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const ACTIVE_BUILD_LOCK_MS = 25 * 60 * 1000;

export const TG_BTN_DEPLOY_QUEUE = '🚀 Antrean Deploy';

export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface TelegramCardPayload {
  text: string;
  reply_markup?: { inline_keyboard: TelegramInlineButton[][] };
}

interface OrderRow {
  id: string;
  desired_slug: string;
  buyer_name: string;
  buyer_email: string;
  template_id: string | null;
  status: string;
  is_test: number;
  provisioned_at: string | null;
}

export interface AutoAliasResult {
  alias: string;
  status: 'created' | 'exists' | 'manual_fallback';
  note: string;
}

async function cfJson(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`${CF_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    result?: unknown;
    result_info?: { total_pages?: number };
    errors?: Array<{ message?: string }>;
  } | null;
  return { ok: res.ok && data?.success !== false, status: res.status, data };
}

/**
 * Buat alias `cf-<slug>@makeitbetter.my.id` otomatis via Cloudflare Email Routing
 * bila `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` tersedia; bila belum/gagal, kembali
 * bersih ke panduan manual tanpa memblokir deploy.
 */
export async function ensureClientEmailAliasAuto(slug: string): Promise<AutoAliasResult> {
  const alias = `cf-${slug}@${ALIAS_DOMAIN}`;
  const token = process.env.CLOUDFLARE_EMAIL_ROUTING_API_TOKEN?.trim() || '';
  if (!token) {
    return {
      alias,
      status: 'manual_fallback',
      note: 'Token Email Routing belum dipasang — buat alias ini manual di Cloudflare Email Routing.',
    };
  }

  try {
    const zonesRes = await cfJson(`/zones?name=${encodeURIComponent(ALIAS_DOMAIN)}`, token);
    const zones = Array.isArray(zonesRes.data?.result)
      ? (zonesRes.data.result as Array<{ id?: string; name?: string; account?: { id?: string } }>)
      : [];
    const zone = zones.find((z) => String(z.name ?? '').toLowerCase() === ALIAS_DOMAIN);
    const zoneId = zone?.id?.trim() || '';
    const accountId =
      process.env.OWNER_CLOUDFLARE_ACCOUNT_ID?.trim() ||
      process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
      zone?.account?.id?.trim() ||
      '';
    if (!zoneId || !accountId) {
      return {
        alias,
        status: 'manual_fallback',
        note: 'Zona domain/Account ID owner tidak terbaca — buat alias manual di Cloudflare.',
      };
    }

    const addrRes = await cfJson(
      `/accounts/${accountId}/email/routing/addresses?per_page=50`,
      token
    );
    const addresses = Array.isArray(addrRes.data?.result)
      ? (addrRes.data.result as Array<{ email?: string; verified?: unknown }>)
      : [];
    const verified = addresses.filter(
      (a) => typeof a.email === 'string' && a.email.trim() && Boolean(a.verified)
    );
    if (verified.length === 0) {
      return {
        alias,
        status: 'manual_fallback',
        note: 'Belum ada Gmail tujuan Verified di Email Routing — buat alias manual di Cloudflare.',
      };
    }
    const destination = String(verified[0].email).trim();

    // Cek aturan yang sudah ada (dengan paginasi aman)
    for (let page = 1; page <= 20; page += 1) {
      const rulesRes = await cfJson(
        `/zones/${zoneId}/email/routing/rules?page=${page}&per_page=50`,
        token
      );
      if (!rulesRes.ok) break;
      const rules = Array.isArray(rulesRes.data?.result)
        ? (rulesRes.data.result as Array<{
            enabled?: boolean;
            matchers?: Array<{ field?: string; value?: string }>;
          }>)
        : [];
      const found = rules.find((r) =>
        r.matchers?.some(
          (m) =>
            String(m.field ?? '').toLowerCase() === 'to' &&
            String(m.value ?? '').toLowerCase() === alias
        )
      );
      if (found) {
        return {
          alias,
          status: 'exists',
          note:
            found.enabled === false
              ? 'Alias sudah ada tetapi nonaktif — aktifkan di Cloudflare Email Routing.'
              : `Alias sudah aktif (forward ke ${destination}).`,
        };
      }
      const totalPages = Number(rulesRes.data?.result_info?.total_pages || 1);
      if (page >= totalPages || rules.length < 50) break;
    }

    const created = await cfJson(`/zones/${zoneId}/email/routing/rules`, token, {
      method: 'POST',
      body: JSON.stringify({
        name: `Alias klien ${slug}`,
        enabled: true,
        matchers: [{ type: 'literal', field: 'to', value: alias }],
        actions: [{ type: 'forward', value: [destination] }],
      }),
    });
    if (!created.ok) {
      const msg = created.data?.errors?.[0]?.message || `HTTP ${created.status}`;
      return {
        alias,
        status: 'manual_fallback',
        note: `Gagal buat alias otomatis (${msg}) — buat manual di Cloudflare Email Routing.`,
      };
    }

    return {
      alias,
      status: 'created',
      note: `Alias dibuat otomatis (forward ke ${destination}).`,
    };
  } catch {
    return {
      alias,
      status: 'manual_fallback',
      note: 'Koneksi Cloudflare Email Routing terganggu — buat alias manual di dashboard.',
    };
  }
}

export async function countTodayWibDeployJobs(): Promise<number> {
  try {
    await ensureClientDeployTable();
    const nowWib = new Date(Date.now() + WIB_OFFSET_MS);
    const startWibUtcMs =
      Date.UTC(nowWib.getUTCFullYear(), nowWib.getUTCMonth(), nowWib.getUTCDate()) - WIB_OFFSET_MS;
    const rows = await queryD1<{ total: number }>(
      `SELECT COUNT(*) AS total FROM client_deploy_jobs WHERE created_at >= ?`,
      [new Date(startWibUtcMs).toISOString()]
    );
    return Number(rows[0]?.total ?? 0);
  } catch {
    return 0;
  }
}

async function fetchOrderForDeploy(orderId: string): Promise<OrderRow | null> {
  const rows = await queryD1<OrderRow>(
    `SELECT id, desired_slug, buyer_name, buyer_email, template_id, status, is_test, provisioned_at
     FROM orders WHERE id = ? LIMIT 1`,
    [orderId]
  );
  return rows[0] ?? null;
}

/**
 * Kartu Langkah 1 setelah aktivasi order (atau saat dipilih dari Antrean Deploy).
 * Sengaja TIDAK memunculkan tautan token bersamaan dengan tautan daftar Cloudflare.
 */
export async function buildPostActivationDeployCard(
  orderId: string
): Promise<TelegramCardPayload | null> {
  const order = await fetchOrderForDeploy(orderId);
  if (!order || order.status !== 'activated' || Number(order.is_test) === 1 || !order.desired_slug) {
    return null;
  }

  const [aliasRes, todayCount] = await Promise.all([
    ensureClientEmailAliasAuto(order.desired_slug),
    countTodayWibDeployJobs(),
  ]);

  const aliasBadge =
    aliasRes.status === 'created'
      ? '✅ Dibuat otomatis'
      : aliasRes.status === 'exists'
        ? '✅ Sudah aktif'
        : '⚠️ Perlu buat manual';

  const lines = [
    `🛠️ <b>Siap Deploy Klien — <code>${escapeTelegramHtml(order.desired_slug)}</code></b>`,
    `Order: <code>${escapeTelegramHtml(order.id)}</code>`,
    `Pembeli: <b>${escapeTelegramHtml(order.buyer_name)}</b>`,
    `Template: <code>${escapeTelegramHtml(order.template_id || 'os-desktop')}</code>`,
    `Login /workspace: <code>${escapeTelegramHtml(order.buyer_email)}</code>`,
    '',
    `📧 <b>Alias Akun Cloudflare:</b> <code>${escapeTelegramHtml(aliasRes.alias)}</code>`,
    `Status Alias: ${aliasBadge} — ${escapeTelegramHtml(aliasRes.note)}`,
    ...(todayCount >= 2
      ? [
          '',
          `⚠️ <i>Pengingat SOP: hari ini (WIB) sudah ada ${todayCount} job deploy. Pertimbangkan jeda / ganti IP saat mendaftar akun Cloudflare baru agar tidak kena limit.</i>`,
        ]
      : []),
    '',
    '<b>Langkah 1:</b> Daftar akun Cloudflare baru memakai email alias di atas (bukan akun produksi owner). Setelah akun aktif, tekan tombol <b>Sudah Daftar CF</b> di bawah untuk mendapatkan tautan token sekali pakai.',
  ];

  return {
    text: lines.join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: '🌐 Buka Daftar Akun Cloudflare', url: 'https://dash.cloudflare.com/sign-up' }],
        [
          { text: '🔑 Sudah Daftar CF — Buat Link Token', callback_data: `deploy_ticket_${order.id}` },
          { text: '🔄 Status Deploy', callback_data: `deploy_status_${order.id}` },
        ],
      ],
    },
  };
}

function isJobLockedByActiveBuild(job: ClientDeployJobRow | undefined): boolean {
  if (!job) return false;
  if (job.status !== 'dispatched' && job.status !== 'building') return false;
  const updatedMs = Date.parse(job.updated_at);
  return Number.isFinite(updatedMs) && Date.now() - updatedMs < ACTIVE_BUILD_LOCK_MS;
}

/** Langkah 2: terbitkan tautan form sekali pakai ber-PIN terikat pada `orderId` + `messageId`. */
export async function handleDeployTicketCallback(params: {
  orderId: string;
  chatId: number;
  messageId: number | null;
  siteOrigin: string;
}): Promise<{ ok: boolean; alert: string; card?: TelegramCardPayload }> {
  const order = await fetchOrderForDeploy(params.orderId);
  if (!order) return { ok: false, alert: 'Order tidak ditemukan.' };
  if (Number(order.is_test) === 1) return { ok: false, alert: 'Order tes dilarang di-deploy.' };
  if (order.status !== 'activated') {
    return { ok: false, alert: `Order berstatus "${order.status}", belum activated.` };
  }

  await ensureClientDeployTable();
  const existing = await queryD1<ClientDeployJobRow>(
    `SELECT * FROM client_deploy_jobs WHERE order_id = ? LIMIT 1`,
    [order.id]
  );
  if (isJobLockedByActiveBuild(existing[0])) {
    return {
      ok: false,
      alert: 'Build untuk order ini sedang berjalan di GitHub Actions. Tunggu selesai agar tidak dobel.',
    };
  }

  const ticket = await createDeployTicket({
    orderId: order.id,
    slug: order.desired_slug,
    telegramChatId: String(params.chatId),
    telegramMessageId: params.messageId,
  });

  const formUrl = `${params.siteOrigin.replace(/\/$/, '')}/deploy-klien?t=${encodeURIComponent(ticket.token)}`;
  const card: TelegramCardPayload = {
    text: [
      `🔑 <b>Langkah 2 — Buat API Token &amp; Kirim (<code>${escapeTelegramHtml(order.desired_slug)}</code>)</b>`,
      `Order: <code>${escapeTelegramHtml(order.id)}</code>`,
      '',
      'Di akun Cloudflare klien (bukan owner), buat <b>Custom Token</b> dengan 5 izin wajib:',
      '• Account Settings: <b>Read</b>',
      '• D1: <b>Edit</b>',
      '• Workers Scripts: <b>Edit</b>',
      '• Workers KV Storage: <b>Edit</b>',
      '• Workers R2 Storage: <b>Edit</b>',
      '',
      'Lalu buka formulir aman di bawah (PIN Owner, sekali pakai, berlaku 30 menit). Jangan paste API Token di chat Telegram.',
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: '⚙️ Buka Halaman API Tokens CF', url: 'https://dash.cloudflare.com/profile/api-tokens' }],
        [{ text: '🚀 Masukkan Token & Mulai Deploy (PIN)', url: formUrl }],
        [{ text: '🔄 Cek Status Deploy', callback_data: `deploy_status_${order.id}` }],
      ],
    },
  };

  return { ok: true, alert: 'Tautan form ber-PIN dibuat (berlaku 30 menit).', card };
}

/** Cek status deploy terkini untuk 1 order + tombol aksi kontekstual. */
export async function handleDeployStatusCallback(
  orderId: string
): Promise<{ ok: boolean; alert: string; card?: TelegramCardPayload }> {
  await ensureClientDeployTable();
  const [order, jobRows] = await Promise.all([
    fetchOrderForDeploy(orderId),
    queryD1<ClientDeployJobRow>(`SELECT * FROM client_deploy_jobs WHERE order_id = ? LIMIT 1`, [
      orderId,
    ]),
  ]);
  if (!order) return { ok: false, alert: 'Order tidak ditemukan.' };
  const job = jobRows[0];

  if (!job) {
    const firstCard = await buildPostActivationDeployCard(order.id);
    return firstCard
      ? { ok: true, alert: 'Belum ada job deploy — tampilkan Langkah 1.', card: firstCard }
      : { ok: false, alert: 'Order belum siap di-deploy.' };
  }

  const statusLabel: Record<string, string> = {
    pending_token: '⏳ Menunggu Token Cloudflare',
    dispatched: '📡 GitHub Actions Terpicu',
    building: '🔨 Sedang Build & Deploy',
    online: '✅ ONLINE',
    failed: '❌ GAGAL',
  };
  const ver = [job.app_version, job.commit_sha?.slice(0, 7)].filter(Boolean).join(' · ');

  const lines = [
    `📋 <b>Status Deploy — <code>${escapeTelegramHtml(job.slug)}</code></b>`,
    `Order: <code>${escapeTelegramHtml(job.order_id)}</code>`,
    `Status: <b>${statusLabel[job.status] || escapeTelegramHtml(job.status)}</b>`,
    job.stage ? `Tahap: ${escapeTelegramHtml(job.stage)}` : '',
    job.site_url ? `Situs: ${escapeTelegramHtml(job.site_url)}` : '',
    ver ? `Versi: <code>${escapeTelegramHtml(ver)}</code>` : '',
    job.status === 'online'
      ? `Media R2: ${job.r2_pending === 1 ? '⏳ Menunggu aktivasi R2 klien' : '✅ R2 aktif'}`
      : '',
    job.last_error ? `Kendala: <i>${escapeTelegramHtml(job.last_error)}</i>` : '',
  ].filter(Boolean);

  const buttons: TelegramInlineButton[][] = [];
  if (job.status === 'online') {
    if (job.r2_pending === 1) {
      buttons.push([
        { text: '📦 Selesaikan Setup R2', callback_data: `deploy_r2_finish_${job.order_id}` },
      ]);
    }
    buttons.push([
      { text: '🔐 Buat Link Serah Terima Baru (PIN)', callback_data: `deploy_handover_${job.order_id}` },
    ]);
  } else if (job.status === 'failed' || job.status === 'pending_token') {
    buttons.push([
      { text: '🔁 Buat Link Token / Deploy Ulang', callback_data: `deploy_ticket_${job.order_id}` },
    ]);
  }
  buttons.push([{ text: '🔄 Refresh Status', callback_data: `deploy_status_${job.order_id}` }]);

  return {
    ok: true,
    alert: 'Status deploy diperbarui.',
    card: { text: lines.join('\n'), reply_markup: { inline_keyboard: buttons } },
  };
}

/** Tombol "Selesaikan Setup R2": picu `update_template` via GitHub Actions untuk finalisasi Deferred R2. */
export async function handleFinishR2Callback(params: {
  orderId: string;
  chatId: number;
  messageId: number | null;
}): Promise<{ ok: boolean; alert: string; card?: TelegramCardPayload }> {
  await ensureClientDeployTable();
  const rows = await queryD1<ClientDeployJobRow>(
    `SELECT * FROM client_deploy_jobs WHERE order_id = ? LIMIT 1`,
    [params.orderId]
  );
  const job = rows[0];
  if (!job) return { ok: false, alert: 'Data deploy klien tidak ditemukan.' };
  if (isJobLockedByActiveBuild(job)) {
    return { ok: false, alert: 'Build klien ini sedang berjalan. Tunggu selesai dulu.' };
  }
  if (job.status !== 'online') {
    return { ok: false, alert: 'Situs klien belum berstatus online.' };
  }
  if (job.r2_pending !== 1) {
    return { ok: false, alert: 'R2 klien ini sudah aktif (tidak sedang menunggu setup R2).' };
  }

  const dispatch = await triggerGithubDeployWorkflow({
    actionType: 'update_template',
    slug: job.slug,
    orderId: job.order_id,
  });
  if (!dispatch.ok) {
    return { ok: false, alert: dispatch.error || 'Gagal memicu GitHub Actions.' };
  }

  const now = new Date().toISOString();
  await queryD1(
    `UPDATE client_deploy_jobs
       SET status = 'dispatched',
           stage = 'Menyelesaikan aktivasi R2 & deploy ulang...',
           telegram_chat_id = ?,
           telegram_message_id = COALESCE(?, telegram_message_id),
           last_error = NULL,
           updated_at = ?
     WHERE order_id = ?`,
    [String(params.chatId), params.messageId, now, job.order_id]
  );

  return {
    ok: true,
    alert: 'Finalisasi R2 dipicu di GitHub Actions.',
    card: {
      text: [
        `📦 <b>Menyelesaikan Setup R2 — <code>${escapeTelegramHtml(job.slug)}</code></b>`,
        `Order: <code>${escapeTelegramHtml(job.order_id)}</code>`,
        'Status: <b>📡 GitHub Actions Terpicu</b>',
        'Runner akan mengecek R2 klien, memfinalisasi flag D1, dan memperbarui Worker. Progres akan muncul di pesan ini.',
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [[{ text: '🔄 Cek Status Deploy', callback_data: `deploy_status_${job.order_id}` }]],
      },
    },
  };
}

/** Buat ulang tautan serah terima sekali-baca ber-PIN untuk order yang sudah online. */
export async function handleReissueHandoverCallback(
  orderId: string,
  siteOrigin: string
): Promise<{ ok: boolean; alert: string; card?: TelegramCardPayload }> {
  await ensureClientDeployTable();
  const rows = await queryD1<ClientDeployJobRow>(
    `SELECT * FROM client_deploy_jobs WHERE order_id = ? LIMIT 1`,
    [orderId]
  );
  const job = rows[0];
  if (!job || job.status !== 'online') {
    return { ok: false, alert: 'Order belum berstatus online.' };
  }

  const ticket = await createHandoverTicket(job.order_id);
  const url = `${siteOrigin.replace(/\/$/, '')}/deploy-klien/serah-terima?t=${encodeURIComponent(ticket.token)}`;
  return {
    ok: true,
    alert: 'Link serah terima baru dibuat (sekali baca, ber-PIN).',
    card: {
      text: [
        `🔐 <b>Serah Terima Aman — <code>${escapeTelegramHtml(job.slug)}</code></b>`,
        `Order: <code>${escapeTelegramHtml(job.order_id)}</code>`,
        job.site_url ? `Situs: ${escapeTelegramHtml(job.site_url)}` : '',
        'Tautan sekali baca baru siap dibuka memakai PIN Owner.',
      ]
        .filter(Boolean)
        .join('\n'),
      reply_markup: {
        inline_keyboard: [
          [{ text: '🔐 Buka Serah Terima Aman (PIN)', url }],
          ...(job.r2_pending === 1
            ? [[{ text: '📦 Selesaikan Setup R2', callback_data: `deploy_r2_finish_${job.order_id}` }]]
            : []),
          [{ text: '🔄 Status Deploy', callback_data: `deploy_status_${job.order_id}` }],
        ],
      },
    },
  };
}

/** Papan rekap Antrean Deploy agar owner tidak perlu scroll chat saat ada 2+ order bersamaan. */
export async function buildDeployQueuePayload(): Promise<TelegramCardPayload> {
  await ensureClientDeployTable();
  const rows = await queryD1<{
    order_id: string;
    desired_slug: string;
    buyer_name: string;
    job_status: string | null;
    r2_pending: number | null;
    stage: string | null;
  }>(
    `SELECT o.id AS order_id,
            o.desired_slug,
            o.buyer_name,
            j.status AS job_status,
            j.r2_pending,
            j.stage
     FROM orders o
     LEFT JOIN client_deploy_jobs j ON j.order_id = o.id
     WHERE o.status = 'activated'
       AND COALESCE(o.is_test, 0) = 0
       AND (
         o.provisioned_at IS NULL
         OR j.status IN ('pending_token', 'dispatched', 'building', 'failed')
         OR (j.status = 'online' AND COALESCE(j.r2_pending, 0) = 1)
       )
     ORDER BY o.updated_at DESC
     LIMIT 12`
  );

  if (rows.length === 0) {
    return {
      text: '🚀 <b>Antrean Deploy Kosong</b>\n\nSemua order aktif sudah selesai di-deploy dan R2 sudah aktif.',
    };
  }

  const lines = [
    `🚀 <b>Antrean Deploy Klien (${rows.length})</b>`,
    'Pilih order di bawah untuk lanjut deploy, cek progres, atau selesaikan R2:',
    '',
  ];
  const buttons: TelegramInlineButton[][] = [];

  for (const r of rows) {
    const tag =
      !r.job_status
        ? '🆕 Belum mulai'
        : r.job_status === 'online' && r.r2_pending === 1
          ? '📦 Tunggu R2'
          : r.job_status === 'building' || r.job_status === 'dispatched'
            ? '🔨 Build'
            : r.job_status === 'failed'
              ? '❌ Gagal'
              : '⏳ Tunggu token';
    lines.push(
      `• <b>${escapeTelegramHtml(r.desired_slug)}</b> (${escapeTelegramHtml(r.buyer_name)}) — ${tag}`
    );
    buttons.push([
      {
        text: `${tag} · ${r.desired_slug}`,
        callback_data: r.job_status ? `deploy_status_${r.order_id}` : `deploy_card_${r.order_id}`,
      },
    ]);
  }

  return {
    text: lines.join('\n'),
    reply_markup: { inline_keyboard: buttons },
  };
}
