# Audit penuh kode Opsi A (GitHub Actions + Vault R2 + Telegram) & pagar human error

- **Tanggal:** 2027-01-01
- **Status:** Audit penuh selesai. Kode tidak diubah. Menunggu izin owner untuk eksekusi bertahap (Tahap 1 → 2 → 3).
- **Pemicu:** owner meminta pemeriksaan menyeluruh tanpa skip atas kode aktual untuk Opsi A, versi usang GitHub Actions, celah bot, detail kecil, dan skenario human error fatal.

## Temuan nyata di kode aktual

1. **`.github/workflows/pengelola-klien.yml` usang & belum siap:**
   - Masih `node-version: 20` (baris 86), sedangkan `.github/workflows/quality.yml:27` sudah `node-version: 24` (Next 16.3.6, Wrangler 4.105, OpenNext 1.20.1).
   - Tanpa `permissions: contents: read` dan tanpa `concurrency:` per slug (risiko double-deploy balapan).
   - Input `template_key` hanya `os-desktop`/`infinite-canvas` (kurang `spatial-gallery`, `leafthrough`, dan multi-template `order_items`).
   - Satu secret `CF_API_TOKEN` untuk semua klien; mengunggah `arsip-klien/` jadi artifact 7 hari (bocor kredensial).
   - Env Resend (`NOTIFICATION_PROVIDER`, `NOTIFICATION_API_KEY`, `NOTIFICATION_DEFAULT_FROM`) tidak dikirim ke runner → `sendWebsiteOnlineEmail()` (`scripts/onboarding/notify-online.ts:248-255`) selalu skip.

2. **Tabrakan env `CLOUDFLARE_ACCOUNT_ID` antara owner vs klien:**
   - `scripts/cloudflare/backup-common.ts:182` dan `scripts/onboarding/cloud-manager.ts:128` membaca `CLOUDFLARE_ACCOUNT_ID` untuk mengakses **D1 owner**, sementara `cloud-manager.ts:185` memakainya untuk akun **klien**. Harus dipisah tegas (`OWNER_CLOUDFLARE_*` vs klien dari vault).

3. **Keamanan Vault R2 (`client-vault/<slug>.enc`) sudah diverifikasi:**
   - `src/app/api/r2/[...key]/route.ts:145-162` dan `workers/r2-public/src/index.js:1,71-74` memakai allowlist (`assets/`, `temp/`, `sites/`, `platform/`, `ffmpeg/`), jadi `client-vault/` otomatis 404 di proxy publik.
   - Semua skrip orphan cleanup (`scripts/cloudflare/audit-orphan-*.ts`, `cleanup-replaced-order-proofs.ts`) memakai prefix spesifik sehingga tidak menyentuh `client-vault/`.
   - Owner tetap wajib memastikan public `r2.dev` pada bucket `portfolio-template-media` **mati** di dashboard Cloudflare.
   - Enkripsi AES-256-GCM memakai WebCrypto native (tanpa dependency baru, tanpa limit 100 GitHub Secrets).

4. **Bot Telegram & Middleware:**
   - `telegram_admin_state` (`src/lib/telegram/adminCommands.ts:49-128`) hanya 1 slot global → wajib tabel/state per `orderId` + lock anti-dobel-deploy.
   - Halaman form sekali pakai harus dilindungi token sekali pakai + `ADMIN_PIN` (karena in-app browser Telegram tidak berbagi cookie Chrome), plus `requireOwnerMode()` + `STOREFRONT_ONLY_PREFIXES` (`src/middleware.ts:20`), dan route callback progress diatur di `src/middleware/csrf.ts` dengan `DEPLOY_CALLBACK_SECRET` timing-safe.
   - Tambahkan step `if: failure()` di workflow agar pesan Telegram tidak nyangkut saat `npm ci`/build crash.
   - `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` belum ada di `.env.local` / `scripts/cloudflare/put-worker-secrets.ts` → butuh fallback manual.

## Pagar human error fatal yang wajib dipasang

- Tolak keras jika `accountId` input === `OWNER_CLOUDFLARE_ACCOUNT_ID` (mencegah deploy klien menimpa akun produksi owner).
- Tolak keras jika `accountId` sudah pernah dipakai slug klien lain di D1 owner (mencegah 2 klien numpang 1 akun Cloudflare).
- Jangan simpan password admin / link wizard di URL `wa.me` tombol Telegram; gunakan halaman serah terima sekali-baca ber-PIN.
- Tetap cek mutasi manual (no auto-aktivasi), larangan kartu owner di R2 klien, simpan `CLIENT_VAULT_MASTER_KEY` di cadangan offline, tampilkan versi + commit hash pada hasil deploy, dan sertakan kolom opsional password akun CF di vault terenkripsi (plus pengingat OTP login CF masuk Gmail owner).

## Penanganan 2+ pesanan bersamaan di Telegram

- Nol balasan teks di chat untuk deploy (semua input lewat halaman form ber-PIN yang terkunci ke `orderId` + `slug` sehingga `telegram_admin_state` 1-slot tidak terpakai dan order A/B tidak saling menimpa).
- 1 order = 1 kartu pesan mandiri (`message_id` per `orderId` di D1); setiap tombol terikat `orderId` sendiri; GitHub Actions jalan paralel antar slug berbeda (`concurrency` hanya mengunci slug yang sama).
- Papan rekap di menu bot (`Antrean Deploy` / bagian di `Order Pending`) menampilkan daftar order aktif yang belum deploy, sedang build, atau menunggu R2 supaya owner tidak perlu scroll chat.
- Pengingat ramah jika sudah >=2 akun Cloudflare dibuat di hari WIB yang sama (jeda/ganti IP sesuai SOP).

## Rencana 3 tahap (hemat token)

- **Tahap 1:** Perbaiki `pengelola-klien.yml` (Node 24, concurrency, tanpa artifact, Resend secrets), pisah env owner vs klien di `cloud-manager.ts` + `notify-online.ts`, buat modul Vault AES-256-GCM R2 + unit test.
- **Tahap 2:** Halaman form sekali pakai ber-PIN + pre-flight tes 5 izin + tolak akun owner/duplikat + trigger GitHub Actions + callback progress + halaman serah terima aman.
- **Tahap 3:** Sambungkan ke bot Telegram (buat alias otomatis + fallback, kartu 2 tombol, progress real-time, retry, tombol Selesaikan Setup R2) + perbarui `put-worker-secrets.ts`.

## Tidak dikerjakan

Tidak ada perubahan kode. Order tes `ORD-20261226-92AFAF` tidak disentuh.
