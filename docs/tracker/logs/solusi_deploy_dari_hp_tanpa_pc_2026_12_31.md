# Solusi: deploy klien dari HP tanpa menyalakan PC

- **Tanggal:** 2026-12-31
- **Status:** Diskusi. Kode tidak diubah. Menunggu izin owner untuk memperbaiki jalur GitHub Actions.
- **Pemicu:** owner minta solusi deploy tanpa nyalakan PC, dan bisa deploy di HP.

## Fakta

- HP tidak bisa compile OpenNext. Yang bisa: HP sebagai remote, komputer lain yang mengerjakan build.
- Workflow `.github/workflows/pengelola-klien.yml` sudah ada di GitHub `raaOS/portfolio-template`. Halaman Actions: **This workflow has no runs yet.**
- Workflow itu belum siap:
  - `assertSlugReadyForProvision()` butuh D1 owner. Runner tidak punya `.env.local`.
  - `getD1ApiConfig()` memakai `CLOUDFLARE_ACCOUNT_ID` dulu. Di workflow, nilai itu Account ID klien. Secret owner dan klien tidak boleh memakai nama env yang sama.
  - Satu secret `CF_API_TOKEN` untuk semua klien. Produk ini 1 klien = 1 akun Cloudflare.
  - Token tidak boleh masuk input form; input `workflow_dispatch` tampil di log.
  - Template form hanya `os-desktop` dan `infinite-canvas`. Yang dijual juga `spatial-gallery` dan `leafthrough`.
  - `update_template` butuh `arsip-klien/<slug>/config.env`, yang tidak ada di runner.
  - Artifact 7 hari berisi `config.env` klien.
- `cloud-manager.ts` sudah mendukung deferred R2 saat error 10042. Panduan HP masih menulis sebaliknya.
- `main` lokal 4 commit di depan `origin/main`. Kerja 1.6.46 masih belum commit. Deploy dari GitHub memakai kode yang sudah di-push, bukan folder laptop.
- Aktivasi dari Telegram di HP sudah ada. Itu menandai lunas, belum deploy.
- Tombol deploy di QRIS Detect ditolak pada diskusi sebelumnya.

## Opsi

1. **Perbaiki GitHub Actions.** HP membuka GitHub, isi slug + Account ID klien, runner yang build dan deploy. Token klien disimpan sebagai secret per slug, bukan diketik di form. Ini jalur yang sudah disiapkan repo.
2. **Sewa VPS kecil yang selalu nyala**, portal dibuka dari browser HP. Lebih mirip `PENGELOLA_KLIEN.bat`, tetapi portal harus dikunci karena sekarang hanya untuk localhost.
3. **Mesin rumah selalu nyala.** Tetap sebuah PC. Tidak memenuhi syarat “tanpa nyalakan PC”.

## Rekomendasi

Opsi 1. Urutan pakai dari HP:

1. Cek mutasi.
2. Aktifkan order di Telegram.
3. Buat akun Cloudflare klien + API Token di browser HP, sekali per klien.
4. Simpan token itu sebagai secret GitHub per slug, dari browser HP. Jangan tempel token di form Actions.
5. Jalankan workflow `Pengelola Klien`. Runner yang provision + deploy.
6. Salin pesan WhatsApp dari ringkasan job.

Yang harus diperbaiki di kode sebelum dipakai: secret D1 owner terpisah dari kredensial klien, token per slug, template lengkap, simpan arsip klien tanpa artifact berisi secret, update template membaca secret slug itu, panduan HP diselaraskan.

Jangan deploy dari Worker produksi. Jangan taruh token klien di D1 owner. Jangan auto-aktivasi dari QRIS.

## Belum dicek

`gh` tidak terpasang di mesin ini, jadi daftar secret GitHub tidak dibaca. Workflow belum pernah dijalankan.

## Tidak dikerjakan

Tidak ada perubahan workflow, cloud-manager, atau APK. Order tes `ORD-20261226-92AFAF` tidak disentuh.
