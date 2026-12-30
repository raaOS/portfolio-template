# Uji webhook deteksi QRIS setelah instal HP

- **Tanggal:** 2026-12-25
- **Laporan owner:** secret sudah diisi; minta tes. Screenshot: QRIS Detect ada di daftar izin notifikasi, akses nyala.

## Hasil tes

- Lokal `/api/health` = 1.6.30.
- Lokal `POST /api/billing/qris-detect` + secret benar + paket Shopee Partner + Rp12.345 → 200 `unmatched` (tidak ada order aktif nominal itu). Secret lokal bekerja.
- Produksi `/api/health` = 1.6.27.
- Produksi `POST /api/billing/qris-detect` → 403 CSRF. Endpoint deteksi belum ada di Worker produksi.
- `adb devices` kosong. Isi URL/secret di aplikasi HP tidak bisa dibaca dari PC.
- Aplikasi Android hanya mengirim ke URL `https://`. Default: `https://makeitbetter.my.id/api/billing/qris-detect`.

## Belum

- Deploy 1.6.30 + Worker secret produksi.
- Uji notifikasi Shopee Partner sungguhan.
- Commit/deploy hanya jika owner minta.
