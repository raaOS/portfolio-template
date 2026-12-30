# Visual struk disamakan ke mock Gemini

- **Tanggal:** 2026-12-27 01.40
- **Izin owner:** visual dan susunan Gemini; kode diatur AI; printer gambar 1 jangan diganti

## Perubahan

- Printer metalik dan animasi kertas keluar dari slot tidak diubah.
- Kertas: judul STRUK PEMBAYARAN, stepper dalam kotak, metadata dua kolom, total besar, kartu status, barcode bawah.
- Warna ikut tahap: Bayar/Dicek amber, Siap/refund selesai hijau, batal/kedaluwarsa/refund proses merah.
- Dicek tidak memakai stempel lunas dan tidak menulis situs online.
- Tab simulasi, QR palsu, dan tombol Dashboard dari mock tidak dipasang.
- QR asli, Chat Admin, bukti cadangan, 4 langkah, dan jalur refund tetap.

## Verifikasi

- Tes tahap + halaman order: 8/8 PASS.
- tsc 0. eslint file struk 0.
- unslop record --check: 9/9 tautan tetap.
- Struk tes Dicek dicek di browser desktop dan 375 px: printer ada, aksen amber, QR hilang, Chat Admin ada. Order tidak dibatalkan/diaktifkan.

## Belum

- Deploy.
- Commit.
