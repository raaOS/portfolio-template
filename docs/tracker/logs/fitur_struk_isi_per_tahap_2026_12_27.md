# Struk hanya menampilkan isi tahap aktif

- **Tanggal:** 2026-12-27 01.17
- **Izin owner:** `opsi B lakukan` setelah analisis isi struk terlalu panjang

## Perubahan

- Progress jadi satu-satunya status. Badge dobel dihapus.
- Dicek: tidak ada countdown batal otomatis, tidak ada banner hijau ulang, QR tetap hilang.
- Bukti di Dicek dilipat sebagai cadangan. Chat Admin tetap tampil.
- Setelah Bayar, rincian harga dipendekkan jadi total + salin nominal.
- Siap hanya menampilkan alamat situs yang sudah ada. Tidak ada alamat karangan.
- Tampilan printer/kertas lama tetap.

## Verifikasi

- Tes tahap + halaman order: 7/7 PASS.
- `tsc --noEmit`: 0. eslint file struk: 0.
- Struk tes Dicek dicek di browser: stepper, total, bukti terlipat, Chat Admin. QR dan countdown hilang. Order tidak dibatalkan/diaktifkan.
- Tautan `/panduan` di kartu Dicek setelah aktivasi dihapus bersama kartu dobel itu. Tautan panduan tetap ada di tahap Siap.

## Belum

- Deploy.
- Commit.
