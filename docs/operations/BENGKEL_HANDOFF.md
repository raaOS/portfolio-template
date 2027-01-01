# Bengkel Handoff — Dari Kasir ke Kerjaan

Status: alur Opsi A (Telegram + form PIN + GitHub Actions), 2027-01-02.

Panduan ini untuk owner. Isinya urutan kerja setelah **pembeli sudah bayar**, sampai
website klien tayang dan akses diserahkan. Ini menyambungkan kasir
(`/checkout` → order → verifikasi) ke bengkel (akun Cloudflare + deploy).

Portal `PENGELOLA_KLIEN.bat` tetap dipakai untuk beli/grant template, status klien,
custom domain, dan cadangan. Deploy klien baru tidak lagi lewat portal.

## Pemicu

Order berstatus `activated` (kamu menekan **✅ Verifikasi & Aktifkan** di Telegram
atau **Aktifkan** di panel, setelah cek mutasi) mengirim **kartu deploy** ke chat
Telegram admin. Kartu itu pengingat kerja per order, lengkap tombol langkah.

Kalau kartu tidak masuk, buka `/menu` → **🚀 Antrean Deploy**.

## Langkah

### 1. Cek mutasi → aktifkan

- Cek mutasi m-Banking / QRIS dulu, **baru** tekan tombol aktivasi.
- Jangan paste API Token, PIN, atau isi `.env.local` ke chat Telegram.

### 2. Alias email + akun Cloudflare klien

- Kartu Langkah 1 menampilkan alias `cf-<slug>@makeitbetter.my.id`. Kalau status
  alias masih perlu dibuat manual: `npm run client:alias -- <slug>` atau Email
  Routing di zona `makeitbetter.my.id`.
- **Jangan buat akun Gmail baru.** Destination Gmail owner harus sudah terverifikasi.
- Daftarkan akun Cloudflare klien memakai alias itu (Incognito). Pendaftaran tetap
  manual karena Turnstile/CAPTCHA. Klien tidak membuat akun dan tidak menyerahkan
  Account ID/token. Satu-satunya langkah wajib klien: aktivasi R2 via `?onboard=<token>`.
- Jeda wajar 1–2 akun per hari.

### 3. Token 5 izin + form PIN

- Setelah akun aktif, tekan **Sudah Daftar CF** di kartu. Bot memberi tautan form
  sekali pakai (30 menit). Tautan daftar akun dan tautan token sengaja dipisah.
- Di akun Cloudflare **klien** (bukan owner), buat Custom Token dengan 5 izin:
  Account Settings Read, D1 Edit, Workers Scripts Edit, Workers KV Storage Edit,
  Workers R2 Storage Edit.
- Buka form `/deploy-klien`, masukkan PIN owner + Account ID + token. Jangan tempel
  token di Telegram.
- Form menolak akun owner dan Account ID yang sudah dipakai klien lain.

### 4. GitHub Actions men-deploy

- Setelah 5 izin lolos, sistem memicu workflow **Pengelola Klien**. Pantau dari
  tombol **Status Deploy** atau papan **🚀 Antrean Deploy**.
- Hasil: situs `https://<slug>.<subdomain-akun>.workers.dev`. `orders.site_url` dan
  `orders.provisioned_at` terisi otomatis saat status `online`.
- Kalau R2 belum aktif (error 10042), deploy tetap jalan tanpa media. Klien aktivasi
  R2 sendiri, lalu kamu tekan **Selesaikan Setup R2** di Telegram.

### 5. Serah terima sekali baca

- Dari kartu/status, buka tautan `/deploy-klien/serah-terima`. PIN wajib. Halaman
  hanya bisa dibaca sekali.
- Kirim ke klien lewat WhatsApp: URL website, login `/workspace`, email + password.
  Jangan taruh password di URL `wa.me`.
- Login klien: `/workspace/login`. `/admin/*` mengarah ke `/workspace/*`.

## Kalau Klien Lupa Password

Jalur utama adalah reset manual owner-assisted dari komputermu (fitur lupa password self-service lewat `/api/auth/forgot-password` hanya aktif bila provider email Resend dikonfigurasi di situs klien):

```bash
npx tsx scripts/cloudflare/reset-customer-password.ts <folder-arsip> --email admin@klien.com --generate
```

`--generate` membuat password baru yang tinggal kamu kirimkan ke klien.

Reset password dan update template klien yang sudah live masih membutuhkan arsip
kredensial. Cadangan brankas terenkripsi ada di R2 owner (`client-vault/<slug>.enc`).

## Referensi

- [support-playbook.md](./support-playbook.md) — penanganan tiket support.
- [backup-restore-runbook.md](./backup-restore-runbook.md) — backup & restore D1/R2.
- [GLADI_RESIK_KLIEN_PERDANA.md](./GLADI_RESIK_KLIEN_PERDANA.md) — gladi sebelum klien pertama.
- `docs/release/PRODUCTION_DEPLOY_RUNBOOK.md` — checklist rilis situs owner.
