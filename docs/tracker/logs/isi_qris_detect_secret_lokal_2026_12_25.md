# Isi QRIS_DETECT_SECRET lokal

- **Tanggal:** 2026-12-25
- **Izin owner:** "QRIS_DETECT_SECRET apa? km bisa bntu isikan"
- **Batas:** isi secret lokal. Nilai tidak dicatat di log/chat. Worker produksi tidak disentuh.

## Yang dikerjakan

- `QRIS_DETECT_SECRET` = kata sandi webhook. Aplikasi Android mengirim header `x-qris-detect-secret`. Server menolak jika kosong (503) atau tidak cocok (401).
- Key belum ada di `.env.local`. Dibuat nilai acak 64 hex, ditulis ke `.env.local` (gitignored).
- `.dev.vars.example` ditambah placeholder kosong agar kontrak preview selaras.

## Verifikasi

- Lokal `POST /api/billing/qris-detect` tanpa header → 401.
- Header salah → 401.
- Header benar + paket lain → 200 `ignored_package`. Secret lokal terbaca server.

## Belum

- Salin nilai yang sama ke aplikasi Android di HP.
- Worker produksi: secret + deploy kode 1.6.30. Produksi masih 1.6.27.
- Sideload, uji bayar nyata, commit/deploy.
