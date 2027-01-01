# Tahap 3 — Integrasi Bot Telegram Deploy Klien & Update Worker Secrets (2027-01-01)

## Ringkasan
Implementasi Tahap 3 (tahap akhir) dari arsitektur Opsi A (GitHub Actions + Brankas R2 + Bot Telegram). Ringkas, tanpa dependensi baru, nol input teks di chat (aman untuk 2+ order bersamaan), dan lulus seluruh suite tes tanpa regresi.

## Perubahan kode
- `src/lib/telegram/deployFlow.ts` + `deployFlow.test.ts` (baru):
  - `ensureClientEmailAliasAuto(slug)`: membuat alias `cf-<slug>@makeitbetter.my.id` otomatis via Cloudflare Email Routing API jika `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` ada, dengan fallback panduan manual yang bersih bila belum ada/gagal.
  - `buildPostActivationDeployCard(orderId)`: kartu Langkah 1 mandiri per order (menolak `is_test = 1` dan non-activated), pengingat SOP jika ≥2 job hari WIB ini, tautan daftar Cloudflare terpisah dari tautan token.
  - `handleDeployTicketCallback()`: lock anti-dobel-deploy (25 menit saat `dispatched`/`building`), menerbitkan tautan form ber-PIN 30 menit + panduan 5 izin wajib.
  - `handleDeployStatusCallback()`, `handleFinishR2Callback()` (memicu `update_template` untuk finalisasi Deferred R2), `handleReissueHandoverCallback()`, dan `buildDeployQueuePayload()` (papan rekap `🚀 Antrean Deploy`).
- `src/lib/telegram/adminCommands.ts` & `src/app/api/telegram/webhook/route.ts`:
  - Tambah tombol menu `🚀 Antrean Deploy` (dan perintah `/deploy`).
  - Kirim kartu deploy mandiri otomatis setelah `confirm_activate_<orderId>` sukses (non-fatal bila gagal).
  - Tangani callback `deploy_card_*`, `deploy_ticket_*`, `deploy_status_*`, `deploy_r2_finish_*`, dan `deploy_handover_*`.
- `src/lib/services/clientDeployService.ts`:
  - Callback `online` kini langsung mencatat `orders.site_url` dan `orders.provisioned_at` (mencegah order sudah online tertinggal di `Antrean Deploy` jika email Resend skip/gagal), serta menyertakan tombol `📦 Selesaikan Setup R2` saat `r2Pending = true` dan `🔁 Coba Deploy Ulang` saat `status = failed`.
- `scripts/onboarding/cloud-manager.ts`:
  - Jalur `handleUpdate()` kini mengirim callback progress (`building`, `online` dengan status `r2Pending` aktual setelah finalisasi D1, dan `failed`).
- `scripts/cloudflare/put-worker-secrets.ts`:
  - Menambahkan 5 secret owner-only baru (`CLOUDFLARE_EMAIL_ROUTING_API_TOKEN`, `CLIENT_VAULT_MASTER_KEY`, `DEPLOY_CALLBACK_SECRET`, `GITHUB_DEPLOY_REPO`, `GITHUB_DEPLOY_TOKEN`).

## Verifikasi nyata
- `npx tsc --noEmit`: lulus (exit code 0).
- `npx eslint`: 0 error, 0 warning.
- `npx vitest run` (9 file uji Tahap 1–3 + `telegram/webhook/route.test.ts`): **9 file lulus, 128/128 tes lulus**.
- `npx tsx scripts/onboarding/cloud-manager.ts`: modul ter-resolve bersih.

## Belum dijalankan / Langkah berikutnya
- Seluruh kode Tahap 1–3 masih lokal (belum commit/push/deploy produksi).
- Menunggu instruksi owner untuk: (1) generate & pasang secrets di Worker owner + GitHub Secrets, (2) commit + push + deploy situs owner, (3) 1× uji live end-to-end.
