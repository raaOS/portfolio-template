# Deploy 1.6.30 dan uji deteksi QRIS produksi

- **Tanggal:** 2026-12-25
- **Izin owner:** "deploy kode 1.6.30 lalu test"
- **Worker:** `portfolio-os-template`, version `52d2d50b-224c-41fc-bdb9-539ce3225387`

## Yang dikerjakan

- `QRIS_DETECT_SECRET` ditulis ke Worker. Nilai tidak dicatat.
- `npm run deploy` lulus. Pre-deploy: tsc, lint, vitest 1953 PASS.
- Dev server lokal di port 3000 dihentikan karena deploy menolak jika port itu dipakai.
- Deploy membawa kode lokal yang belum di-commit, termasuk homepage single-page, Video Hero, Workspace tenang, dan deteksi QRIS.

## Verifikasi produksi

- `https://makeitbetter.my.id/api/health` = 1.6.30, database connected.
- Homepage 200. Checkout 200.
- `POST /api/billing/qris-detect` tanpa/salah secret → 401.
- Secret benar + Rp12.345 → 200 `unmatched`.
- Paket lain → 200 `ignored_package`.

## Belum

- Notifikasi Shopee Partner sungguhan dari HP.
- Commit git belum diminta.
