# Bengkel Handoff — Dari Kasir ke Kerjaan

Status: v1.3.16.

Panduan ini untuk owner. Isinya urutan kerja setelah **pembeli sudah bayar**, sampai
website klien tayang dan akses diserahkan. Ini adalah "otot" yang menyambungkan kasir
(`/checkout` → order → verifikasi) ke bengkel (provisioning + deploy).

## Pemicu

Order berstatus `activated` (kamu menekan **✅ Verifikasi & Aktifkan** di Telegram
setelah cek mutasi) akan otomatis mengirim **tiket kerja** ke chat Telegram admin.
Isi tiket: ID order, slug, nama/WA/email pembeli, URL website, dan daftar 6 langkah
di bawah ini.

Pesan itu pengingat, bukan sistem kerja — pekerjaan tetap dijalankan kamu.

## 6 Langkah

### 1. Order aktif → tiket masuk

- Cek mutasi m-Banking / QRIS dulu, **baru** tekan tombol aktivasi.
- Tunggu tiket kerja masuk di Telegram. Catat slug dan nominalnya.
- Kalau tiket tidak masuk, order tetap aktif — tiket hanya pengingat.

### 2. Siapkan alias email klien

- **Jangan buat akun Gmail baru untuk klien.** Aktifkan Cloudflare Email Routing di
  zona `makeitbetter.my.id` (sekali saja) dan pastikan destination address Gmail
  owner sudah terverifikasi.
- Buat custom address `cf-<slug>@makeitbetter.my.id` yang diteruskan ke Gmail owner:
  `npm run client:alias -- <slug>` (butuh `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` di
  `.env.local`) atau manual di Email -> Email Routing -> Routing rules -> Create
  address. Pakai satu custom address per slug, bukan catch-all terbuka.
- Alias ini dipakai untuk mendaftarkan akun Cloudflare klien dan sebagai Email Login
  Klien di portal (kolom terisi otomatis dari slug; boleh diganti manual bila perlu).
- Simpan password akun Cloudflare + catatan alias di arsip klien
  (`arsip-klien/<slug>/config.env`, kunci manual dipertahankan saat re-provision).
  **Jangan** tempelkan password ke chat atau ke dokumen publik.

### 3. Buat akun Cloudflare klien

- **Owner sendiri** yang mendaftarkan akun Cloudflare klien memakai alias email di
  atas (klien tidak membuat akun Cloudflare dan tidak menyerahkan Account ID/API Token; satu-satunya langkah wajib klien adalah mengaktifkan R2 sendiri via wizard `?onboard=<token>`). Pendaftaran akun tetap manual (Turnstile/CAPTCHA).
- Ambil **Account ID** dan buat **API Token** dengan izin **D1, R2, dan Workers (Edit)**.
  (Sejak v1.3.78 deferred R2: kalau R2 belum diaktifkan di akun klien — butuh
  kartu/PayPal — onboarding **tetap jalan tanpa media**; R2 menyusul setelah klien
  aktivasi via wizard dan kamu klik "Selesaikan Setup". Izin R2 di token tetap
  dibutuhkan untuk finalisasi + "Cek Pending R2".)
- (Izin **Pages** tidak lagi dipakai — deploy & custom domain klien sudah pindah ke Worker; izin Workers dibutuhkan untuk deploy dan penyambungan custom domain.)
- Token inilah yang dipakai portal di langkah berikutnya; portal akan menolak token
  yang tidak valid atau tidak cocok dengan Account ID.

### 4. Jalankan `PENGELOLA_KLIEN.bat`

Dari folder repo, jalankan `PENGELOLA_KLIEN.bat` (portal terbuka di
`http://localhost:4567`). Menu yang dipakai:

| Menu | Fungsi |
|---|---|
| `[1]` Pendaftaran Klien Baru | Verifikasi Account ID + API Token, lalu provisioning **D1** (+ **R2** kalau akun klien sudah aktifkan R2; kalau belum → mode deferred, media menyusul) dan file konfigurasi klien |
| `[2]` Status Klien | Pantau online/offline, versi template, dan domain semua klien |
| `[3]` Kelola Custom Domain Klien | Pasang domain sendiri untuk klien |
| `[4]` Update Versi Template ke Klien | Terapkan bugfix/fitur baru ke klien yang sudah jalan |

Jangan tutup jendela terminal selama portal dipakai.

### 5. Deploy ke akun klien

- Selesaikan provisioning lewat portal (menu `[1]`), lalu deploy.
- Di balik layar portal memanggil `deployClient()` (`scripts/onboarding/client-deploy.ts`):
  build dengan env klien dari `arsip-klien/<slug>/config.env`, lalu
  `npx wrangler deploy --config .open-next/wrangler.client.<slug>.jsonc`
  ke akun klien. (Script lama `scripts/deploy/deploy-customer.sh` sudah dihapus
  pada audit 2026-10-08 — memang tidak pernah dipanggil portal.)
- Hasil akhir: `https://<slug>.workers.dev` (atau custom domain klien).
- **Deferred R2 (v1.3.78):** deploy tetap sukses walau R2 belum aktif — klien
  aktivasi media sendiri via wizard `?onboard=<token>` (link ada di pesan WA
  siap-copy), lalu klik **"Selesaikan Setup"** (= deploy ulang) dan pantau via
  "Cek Pending R2". SOP lengkap: `GLADI_RESIK_KLIEN_PERDANA.md` §10.

### 6. Serah terima + tandai selesai

- Kirim ke klien: URL website, cara login panel (`/admin` → `/admin/login`), dan
  kredensial yang sudah kamu siapkan.
- Simpan semua data klien di folder `arsip-klien/<folder-arsip>/`
  (`config.env` berisi kredensial Cloudflare milik klien — file ini tidak boleh
  masuk git).
- Bukti serah terima (`site_url` + `provisioned_at`) dicatat otomatis oleh portal ke order terkait setelah deploy sukses; pantau status order melalui panel **Pesanan** (`/admin/system/orders`) di deployment owner.

## Kalau Klien Lupa Password

Jalur utama adalah reset manual owner-assisted dari komputermu (fitur lupa password self-service lewat `/api/auth/forgot-password` hanya aktif bila provider email Resend dikonfigurasi di situs klien):

```bash
npx tsx scripts/cloudflare/reset-customer-password.ts <folder-arsip> --email admin@klien.com --generate
```

`--generate` membuat password baru yang tinggal kamu kirimkan ke klien.

## Referensi

- [support-playbook.md](./support-playbook.md) — penanganan tiket support.
- [backup-restore-runbook.md](./backup-restore-runbook.md) — backup & restore D1/R2.
- `docs/release/PRODUCTION_DEPLOY_RUNBOOK.md` — checklist rilis ke produksi.
