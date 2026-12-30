# Fitur struk per tahap dan Peta Bisnis

- **Tanggal:** 2026-12-27 01.05
- **Izin owner:** `lakukan` setelah opsi 3; cetak ulang hanya saat tahap berubah; update Peta Bisnis; rombak layout

## Perubahan

- Struk pembeli: 4 langkah Pesanan, Bayar, Dicek, Siap. Batal/refund jalur terpisah.
- QR hanya tampil di tahap Bayar. Setelah deteksi, struk ke Dicek dan QR disembunyikan. Unggah bukti cadangan tetap ada.
- Printer tetap. Cetak ulang hanya saat id tahap berubah, bukan saat polling.
- Panah stepper bergerak ke langkah aktif. Langkah bisa diketuk.
- Tampilan struk lama dikembalikan: printer metalik, kertas krem, kartu slate. Owner menolak restyle brutalisme; yang baru hanya progress tahap.
- Peta Bisnis: deteksi QRIS tidak auto-aktivasi. Batal/refund jadi cabang Fase 2, bukan langkah setelah aktivasi.
- Diagram: panah putus-putus bergerak, filter pelaku, ketuk kotak untuk baca langkah.
- `APP_VERSION` dan changelog: 1.6.34.

## Verifikasi

- Tes tahap + halaman order + versi: 13/13 PASS.
- `tsc --noEmit`: 0 error.
- eslint file tersentuh: 0 error.
- Lokal `/api/health` = 1.6.34.
- Struk tes `ORD-20261226-92AFAF` tampil printer lama + stepper Dicek, QR hilang, Chat Admin ada. Order tidak dibatalkan dan tidak diaktifkan.
- Peta Bisnis dicek setelah login: cabang batal terlihat, filter Pembeli meredupkan kotak lain, ketuk kotak menampilkan langkah.
- Unslop wiring 8/8 tautan dan 12/12 handler tetap. Detector: 9 label kapital kecil di struk, pola kertas struk.

## Belum

- Deploy.
- Commit.
- Batalkan order tes.
