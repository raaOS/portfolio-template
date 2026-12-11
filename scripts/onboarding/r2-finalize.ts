/**
 * Finalisasi Deferred R2 (v1.3.78) — modul bersama portal & CLI.
 *
 * Dipakai setelah deploy klien sukses saat arsip masih bertanda
 * `R2_PENDING="true"`: menulis `media_pending=false` + `wizard_completed=true`
 * ke D1 klien. Nilai string polos 'false'/'true' = JSON valid sehingga
 * `getSiteSetting<T>` (JSON.parse) membacanya benar. Pemanggil yang menghapus
 * baris `R2_PENDING` dari config.env SETELAH fungsi ini sukses: kalau tulis
 * D1 gagal, flag tetap true → run berikutnya menulis ulang (self-healing).
 *
 * Sengaja modul sendiri (bukan diekspor dari server.ts) karena server.ts
 * menjalankan `server.listen` saat di-import — CLI tidak boleh memicunya.
 */
async function cfApi(url: string, token: string, options: RequestInit = {}) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${url}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = (await res.json()) as {
    success: boolean;
    errors?: Array<{ message: string; code?: number }>;
    result?: unknown;
  };
  return { ok: res.ok && data.success, status: res.status, data };
}

async function d1Query(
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
  if (!res.ok) {
    const detail =
      res.data.errors
        ?.map((error) => error.message)
        .filter(Boolean)
        .join('; ') || `HTTP ${res.status}`;
    throw new Error(`Query D1 gagal: ${detail}`);
  }
  const statements = Array.isArray(res.data?.result)
    ? (res.data.result as Array<{ results?: Array<Record<string, unknown>>; error?: string }>)
    : [];
  const failed = statements.find((statement) => statement.error);
  if (failed?.error) {
    throw new Error(`Query D1 gagal: ${failed.error}`);
  }
  return statements.flatMap((statement) => statement.results ?? []);
}

export async function finalizeDeferredMediaInD1(env: Record<string, string>): Promise<string> {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID || '';
  const apiToken = env.CLOUDFLARE_API_TOKEN || '';
  const databaseId = env.CLOUDFLARE_D1_DATABASE_ID || '';
  const siteId = env.CUSTOMER_SITE_ID || env.CUSTOMER_SLUG || '';
  if (!accountId || !apiToken || !databaseId || !siteId) {
    throw new Error('config.env klien tidak lengkap (account/token/database/site).');
  }

  const now = new Date().toISOString();
  const upsertSettingSql = `
    INSERT INTO site_settings (id, site_id, setting_key, setting_value, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(site_id, setting_key)
    DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at;
  `;
  const settings: Array<[string, string]> = [
    ['media_pending', 'false'],
    ['wizard_completed', 'true'],
  ];
  for (const [key, value] of settings) {
    await d1Query(accountId, apiToken, databaseId, upsertSettingSql, [
      `setting_${siteId}_${key}`,
      siteId,
      key,
      value,
      now,
    ]);
  }
  return 'media_pending=false + wizard_completed=true ditulis ke D1 klien';
}
