# Panduan Mengelola Klien dari HP

Deploy klien baru sekarang dikerjakan dari Telegram, tanpa menyalakan laptop dan
tanpa menempel Account ID / API Token ke GitHub.

Jangan paste token, PIN, atau isi `.env.local` ke chat mana pun.

## Alur dari HP

1. Cek mutasi rekening. Baru tekan **Verifikasi & Aktifkan** di Telegram.
2. Bot mengirim kartu **Siap Deploy Klien** untuk order itu. Alias
   `cf-<slug>@makeitbetter.my.id` dibuat otomatis bila token Email Routing terpasang.
3. Buka **Daftar Akun Cloudflare**, daftar memakai alias itu (bukan akun produksi
   owner). Selesaikan verifikasi email di Gmail owner.
4. Tekan **Sudah Daftar CF**. Di HP, buka halaman API Tokens Cloudflare pada akun
   klien. Buat Custom Token dengan 5 izin:
   - Account Settings: Read
   - D1: Edit
   - Workers Scripts: Edit
   - Workers KV Storage: Edit
   - Workers R2 Storage: Edit
5. Tekan **Masukkan Token & Mulai Deploy**. Form minta PIN owner. Token hanya
   diketik di form itu, sekali pakai, berlaku 30 menit.
6. Tunggu status **online** di kartu atau di **🚀 Antrean Deploy**. Build biasanya
   beberapa menit.
7. Buka tautan serah terima sekali baca, salin pesan WhatsApp, kirim ke klien.
   Login klien: `/workspace`.

Kalau R2 belum aktif, situs tetap online tanpa media. Setelah klien selesai wizard
`?onboard=...`, tekan **Selesaikan Setup R2** di Telegram.

## Yang tidak dikerjakan dari form GitHub

Jangan jalankan workflow **Pengelola Klien** secara manual untuk menempel token.
Workflow itu dipicu sistem setelah form PIN lolos. Menjalankan manual tanpa brankas
akan gagal, dan token tidak boleh masuk input workflow.

Update versi template klien yang sudah live, custom domain, dan cadangan masih
lebih aman dari laptop (`PENGELOLA_KLIEN.bat`) karena membutuhkan arsip kredensial.
