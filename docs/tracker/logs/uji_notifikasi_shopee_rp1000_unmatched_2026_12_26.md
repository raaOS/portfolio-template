# Uji notifikasi Shopee Partner Rp1.000

- **Tanggal:** 2026-12-26 23.19
- **Bukti owner:** screenshot dashboard Shopee Partner + QRIS Detect

## Hasil

- Notifikasi tertangkap: `Pembayaran sebesar Rp1.000 diterima`.
- Server: HTTP 200, `unmatched`, tidak ada tepat satu order aktif untuk nominal ini.
- Parser membaca Rp1.000. Rantai Shopee → HP → server lulus.
- Dashboard merchant: Pendapatan Hari Ini Rp1.001, Transaksi Hari Ini 2. Cocok dengan uji Rp1 + Rp1.000.
- Siap ditarik masih Rp0; layar itu bertuliskan terakhir diperbarui 20.00 WIB.

Order tidak diubah. Belum ada order aktif dengan total Rp1.000, jadi `matched` belum diuji.

## Belum

- Order dengan nominal yang sama persis, lalu cek status deteksi.
- Commit git belum diminta.
