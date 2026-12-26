# Uji notifikasi Shopee Partner Rp1

- **Tanggal:** 2026-12-26 23.15
- **Bukti owner:** screenshot Shopee Partner + layar QRIS Detect

## Hasil

Rantai HP → server **lulus**. Izin Aktif. Kiriman terakhir: Notifikasi Shopee Partner, HTTP 200, `unparsed`, "Nominal tidak ditemukan di notifikasi."

Teks notifikasi yang tertangkap: `Pembayaran sebesar Rp1 diterima`. Parser menolak karena pola hanya membaca nominal ≥4 digit atau berpemisah ribuan, dan batas bawah Rp1.000.

Order tidak diubah. Tidak ada pencocokan, karena nominal tidak terbaca dan tidak ada order Rp1.

## Belum

- Tes nominal yang parser bisa baca (minimal Rp1.000, lebih aman Rp1.000 dengan format yang muncul di notifikasi).
- Pencocokan ke order sungguhan.
- Commit/deploy parser: hanya jika owner minta.
