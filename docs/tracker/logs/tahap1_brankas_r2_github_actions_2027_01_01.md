# Tahap 1 — Pondasi Aman Brankas R2 & GitHub Actions Deploy Klien (2027-01-01)

## Ringkasan
Implementasi Tahap 1 dari arsitektur Opsi A (GitHub Actions + Brankas R2 terenkripsi AES-256-GCM + Bot Telegram). Fokus hemat baris, tanpa dependensi baru, tanpa mengubah produksi.

## Perubahan kode
- `src/lib/security/clientVault.ts` (baru): enkripsi/dekripsi AES-256-GCM (WebCrypto murni, AAD terikat `client-vault:<slug>`, kunci master 32 byte) + baca/tulis R2 privat owner (`client-vault/<slug>.enc`) via Cloudflare REST API v4.
- `src/lib/security/clientVault.test.ts` (baru): unit test validasi slug & master key, round-trip IV acak, tolak kunci salah / tamper / tukar slug, dan mock R2 REST API (200/404/403).
- `scripts/onboarding/notify-online.ts` & `notify-online.test.ts`: pemisahan env D1 owner (`OWNER_CLOUDFLARE_*`) agar tidak pernah tertukar dengan env klien; tambah `findActivatedOrderForProvision(slug)`.
- `scripts/onboarding/client-deploy.ts` & `client-deploy.test.ts`: `collectOwnerBlankKeys()` kini juga mereset kunci rahasia owner di `process.env` (`OWNER_CLOUDFLARE_*`, `CLIENT_VAULT_MASTER_KEY`, `NOTIFICATION_*`, `TELEGRAM_*`, dll.) saat build di GitHub Actions yang tidak memiliki `.env.local`.
- `scripts/onboarding/cloud-manager.ts`:
  - `hydrateArchiveFromVault()` + `persistArchiveToVault()` untuk `onboard_client`, `update_template`, `custom_domain`, `detach_domain`.
  - Pagar Human Error #1: tolak keras jika `CLOUDFLARE_ACCOUNT_ID` klien sama dengan `OWNER_CLOUDFLARE_ACCOUNT_ID`.
  - Auto-fill `buyer_name`, `ADMIN_EMAIL` (`buyer_email` order aktif), dan `template_id` dari D1 owner; pisah `CF_ACCOUNT_EMAIL="cf-<slug>@makeitbetter.my.id"` dari `ADMIN_EMAIL`.
  - Hapus referensi GitHub Artifact dari Job Summary.
- `.github/workflows/pengelola-klien.yml`: upgrade Node 24, `npm ci --no-audit --no-fund`, `permissions: contents: read`, `concurrency` per `client_slug`, 4 template + kosong otomatis, aksi `detach_domain`, hapus `CF_API_TOKEN`/`CLIENT_ADMIN_PASSWORD`/upload-artifact, tambah `OWNER_CLOUDFLARE_*` + `CLIENT_VAULT_MASTER_KEY` + Resend + cleanup `rm -rf arsip-klien`.
- `.env.example`: dokumentasi `CLIENT_VAULT_MASTER_KEY`.

## Verifikasi nyata
- `npx tsc --noEmit`: lulus (exit code 0).
- `npx eslint src/lib/security/clientVault.ts src/lib/security/clientVault.test.ts`: 0 error.
- `npx vitest run src/lib/security/clientVault.test.ts scripts/onboarding/notify-online.test.ts scripts/onboarding/client-deploy.test.ts scripts/onboarding/cf-api.test.ts scripts/onboarding/onboard-reuse.test.ts`: **5 file lulus, 95/95 tes lulus**.
- `npx tsx scripts/onboarding/cloud-manager.ts` (smoke load aksi tidak dikenal): modul ter-resolve bersih tanpa error sintaks/impor.

## Belum dijalankan / Langkah selanjutnya
- Belum commit/push & belum diuji live di GitHub Actions (butuh GitHub Secrets dipasang owner terlebih dulu).
- Siap masuk **Tahap 2**: halaman form sekali pakai ber-PIN + cek nyata 5 izin token Cloudflare + pagar tolak akun owner/duplikat + trigger GitHub Actions + callback progress + halaman serah terima sekali-baca.
