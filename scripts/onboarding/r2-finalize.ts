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
import { d1Query } from './cf-api';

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
