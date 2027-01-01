# Client Operations Guide

Panduan ini menjelaskan flow operasional setelah produk dijual ke client.

## Link Client

Setiap klien = 1 deployment sendiri di akun Cloudflare milik klien (contoh slug `urgent`):

- Public site: `https://<slug>.workers.dev` (atau custom domain klien)
- Panel kelola konten: `https://<slug>.workers.dev/workspace/login`

Tidak ada halaman login per-site, dan tidak ada path `/<slug>` di depan halaman —
satu deployment sudah dikhususkan untuk satu klien. Semua login lewat `/workspace/login`
(`/admin/*` mengarah ke `/workspace/*`). Email + password admin di-seed saat deploy
dan diserahkan sekali lewat `/deploy-klien/serah-terima`.
`/setup` bukan bagian alur normal: `POST /api/setup` membalas 400 kalau admin sudah ada.

## Membuat Client Baru

1. Order masuk lewat `/checkout` -> diverifikasi -> diaktifkan (tiket kerja masuk ke
   Telegram admin; lihat `docs/operations/BENGKEL_HANDOFF.md`).
2. Onboarding lewat Telegram (lihat `docs/operations/BENGKEL_HANDOFF.md`):
   owner menyiapkan alias email klien `cf-<slug>@makeitbetter.my.id` (Cloudflare
   Email Routing -> Gmail owner; tidak membuat Gmail baru; otomatis bila
   `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` ada), mendaftarkan akun Cloudflare klien
   memakai alias itu, membuat token 5 izin, lalu mengirim token hanya lewat form
   `/deploy-klien` + PIN. GitHub Actions provisioning D1 `db-<slug>` dan
   R2 `media-<slug>` (atau mode deferred R2) -> seed row site + admin user -> deploy.
   Portal `PENGELOLA_KLIEN.bat` tetap untuk beli/grant template, status, domain, cadangan.
3. Kirim ke klien:
   - link public site
   - link panel `/workspace/login`
   - email + password admin dari halaman serah terima sekali baca (kirim lewat jalur privat)
   - pengingat: kalau lupa password, jalur utama adalah reset owner-assisted
     (`npx tsx scripts/cloudflare/reset-customer-password.ts`), kecuali fitur reset
     lewat email (`/api/auth/forgot-password`) diaktifkan di situs klien.

## Notifikasi Email ke Pembeli

Email struk (saat order dibuat) dan email serah-terima (setelah pembayaran
diverifikasi & order aktif) dikirim lewat provider email generik:

```env
NOTIFICATION_PROVIDER="resend"
NOTIFICATION_API_KEY=""
NOTIFICATION_DEFAULT_FROM=""
NEXT_PUBLIC_APP_URL="https://<slug>.workers.dev"
NEXT_PUBLIC_SITE_URL="https://<slug>.workers.dev"
```

Tanpa ketiga nilai `NOTIFICATION_*`, pembeli tidak menerima email sama sekali.
`NEXT_PUBLIC_APP_URL` menentukan domain yang tampil di dalam link email
(dukungan-SEO/`NEXT_PUBLIC_SITE_URL` dipakai sebagai fallback); keduanya di-set
otomatis `deployClient()` dari `WEBSITE_URL`.

## Flow Project Client

Pembeli mengelola project sendiri lewat panel `/admin` (menu Content & Berkas):

- membuat project baru;
- mengedit title, slug, status, dan metadata;
- upload cover;
- upload gallery image/video sesuai quota;
- publish/unpublish project;
- melihat preview public site setelah ada project published.

Semua self-service lewat panel. Beda kapasitas hanya pada quota site masing-masing.

## Preview Site

Preview public site aktif jika:

- site status `active`;
- site punya minimal 1 project `published`;
- public slug valid;
- media project tersedia di R2.

Jika project masih kosong, UI menampilkan empty state dan tombol tambah project.

## Support Checklist

Saat client melapor error:

- cek site status (`active` atau `suspended`) via `npx tsx scripts/cloudflare/set-site-status.ts --client <folder-arsip>`;
- cek quota project/storage/media;
- cek apakah pembeli masuk lewat `/admin/login` dengan email yang benar;
- cek apakah media berada di prefix `sites/{siteId}/...`;
- cek quota override site (`site_quota_overrides`);
- reset password lewat CLI owner (`reset-customer-password.ts`) kalau pembeli lupa (kecuali fitur email reset aktif).

## Boundary

Client tidak mendapat:

- akses Cloudflare (token tetap di `arsip-klien/<slug>/config.env` milik owner);
- akses portal owner (`PENGELOLA_KLIEN.bat`);
- API token D1/R2;
- akses ke data client lain (setiap client punya deployment sendiri).

Owner tetap bertanggung jawab atas quota, reset manual, suspend/activate, dan support override.
