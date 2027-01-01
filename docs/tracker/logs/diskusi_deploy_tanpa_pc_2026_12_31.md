# Diskusi: deploy klien saat owner tidak di PC

- **Tanggal:** 2026-12-31
- **Status:** Diskusi saja. Kode tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner tanya cara tetap deploy jika tidak di PC.

## Fakta

- HP tidak bisa compile OpenNext. Deploy selalu butuh satu komputer yang hidup: PC rumah, GitHub Actions, atau VPS.
- Jalur HP sudah ada: `.github/workflows/pengelola-klien.yml` + `scripts/onboarding/cloud-manager.ts` + `panduan/PANDUAN_KELOLA_DARI_HP.md`. Trigger manual `workflow_dispatch`.
- Workflow itu belum siap dipakai untuk alur sekarang:
  - hanya mengirim `CLOUDFLARE_ACCOUNT_ID` klien + secret `CF_API_TOKEN`; tidak mengirim kredensial D1 owner;
  - `assertSlugReadyForProvision()` menolak jika D1 owner tidak terkonfigurasi;
  - satu secret token untuk semua klien, padahal 1 klien = 1 akun Cloudflare;
  - dropdown template hanya `os-desktop` dan `infinite-canvas`;
  - `update_template` gagal karena `arsip-klien/` tidak ada di runner;
  - artifact 7 hari berisi `config.env` klien.
- Panduan HP masih menulis deferred R2 tidak didukung; kode `cloud-manager.ts` sudah lanjut tanpa R2 jika error 10042.
- Aktivasi dari Telegram di HP sudah ada. Itu menandai lunas, belum men-deploy.

## Rekomendasi

Mesin rumah yang selalu nyala + portal/antrean. Kredensial klien tetap di `arsip-klien/`, tidak masuk GitHub. Dari HP: cek mutasi, Aktifkan di Telegram; mesin rumah men-deploy jika token klien sudah tersimpan.

GitHub Actions hanya cadangan darurat setelah workflow diperbaiki: secret D1 owner terpisah dari token klien per job, template lengkap, tanpa menaruh token di input form.

Jangan deploy dari Worker produksi. Jangan taruh token klien di D1 owner.
