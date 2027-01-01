# Tahap 2 — Form Sekali Pakai Ber-PIN, Pre-Flight 5 Izin, Callback Progress & Serah Terima Aman (2027-01-01)

## Ringkasan
Implementasi Tahap 2 dari arsitektur Opsi A (GitHub Actions + Brankas R2 + Telegram). Ringkas, tanpa dependensi baru, semua rute owner dibentengi `requireOwnerMode()` (404 di situs klien) + `STOREFRONT_ONLY_PREFIXES`.

## Perubahan kode
- `src/lib/d1-schema.ts`: tambah tabel owner `client_deploy_jobs` + unique partial index `idx_client_deploy_jobs_cf_account` (pagar DB anti 1 akun CF dipakai 2 klien).
- `src/middleware.ts` & `src/middleware/csrf.ts`: blokir `/deploy-klien` & `/api/owner/client-deploy` di situs klien (404); Same-Origin untuk `submit`/`handover`; allowlist CSRF untuk `callback` (diproteksi `DEPLOY_CALLBACK_SECRET` timing-safe).
- `src/lib/services/clientDeployService.ts` + `clientDeployService.test.ts`:
  - `createDeployTicket()` (30 menit, sekali pakai), `createHandoverTicket()` (7 hari, sekali baca), `verifyOwnerPin()`, `verifyDeployCallbackSecret()`.
  - `checkAccountIdSafety()`: Pagar Human Error #1 (tolak Account ID owner) & #2 (tolak Account ID duplikat milik klien lain).
  - `verifyCloudflareClientToken()`: pre-flight paralel 5 izin wajib (Account Settings Read, D1 Edit, Workers Edit, KV Edit, R2 Edit — menerima kode `10042` Deferred R2, menolak `401/403`).
  - `readClientVaultOnServer()` / `writeClientVaultOnServer()`: pakai binding R2 `MEDIA_BUCKET` di Worker produksi, fallback ke REST API di Node lokal.
  - `triggerGithubDeployWorkflow()`, `recordDeployCallback()` (otomatis terbitkan tautan serah terima & update kartu pesan Telegram), `buildHandoverMessage()` (tautan wizard `/?onboard=`).
- 3 API Routes owner-only + `routes.test.ts`:
  - `src/app/api/owner/client-deploy/submit/route.ts` (GET ringkasan aman, POST validasi PIN + rate limit + pagar + 5 izin + simpan Brankas R2 + dispatch GitHub Actions + hanguskan tiket).
  - `src/app/api/owner/client-deploy/callback/route.ts` (POST progress dari GitHub Actions runner).
  - `src/app/api/owner/client-deploy/handover/route.ts` (POST buka kredensial ber-PIN sekali baca + hanguskan token).
- 2 Halaman UI ramah HP (in-app browser Telegram):
  - `src/app/deploy-klien/page.tsx` (form sekali pakai ber-PIN + checklist hasil uji 5 izin).
  - `src/app/deploy-klien/serah-terima/page.tsx` (halaman serah terima sekali baca ber-PIN + salin pesan WA + tombol buka chat WA tanpa password di URL).
- `scripts/onboarding/cloud-manager.ts`, `scripts/onboarding/client-deploy.ts`, `.github/workflows/pengelola-klien.yml`, `.env.example`:
  - Kirim callback `building`/`online`/`failed` (beserta `appVersion`, `commitSha`, `r2Pending`) + fallback `if: failure()` di workflow; reset `DEPLOY_CALLBACK_*` & `GITHUB_DEPLOY_*` dari build klien.

## Verifikasi nyata
- `npx tsc --noEmit`: lulus (exit code 0).
- `npx eslint` (11 file Tahap 2): 0 error, 0 warning.
- `npx vitest run` (7 file uji Tahap 1 + 2): **111/111 tes lulus**.
- `npx tsx scripts/onboarding/cloud-manager.ts`: modul ter-resolve bersih.

## Belum dijalankan / Langkah selanjutnya
- Belum commit/push/deploy produksi.
- Siap masuk **Tahap 3**: sambungkan ke Bot Telegram (`src/app/api/telegram/webhook/route.ts` / `adminCommands.ts`) — alias email otomatis + fallback, kartu 2 tombol per order, tombol rekap `Antrean Deploy`, retry, tombol Selesaikan Setup R2, dan update `scripts/cloudflare/put-worker-secrets.ts`.
