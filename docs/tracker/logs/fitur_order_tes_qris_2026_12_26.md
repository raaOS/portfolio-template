# Order tes deteksi QRIS

- **Tanggal:** 2026-12-26 23.30
- **Izin owner:** "aku setuju" untuk order tes owner-only, tanpa ubah harga publik

## Yang dibuat

- Panel Order & Pembayaran: tombol **Buat order tes**. Nominal dasar Rp1.000–Rp10.000. Server menambah kode unik.
- Order ditandai `is_test`. Tidak memakai harga jual publik. Lantai Rp50.000 tetap.
- Aktivasi diblokir di `activateOrder`, termasuk jalur Telegram. Order tes hanya bisa dibatalkan.
- Checkout publik tetap Rp199.000.

## Verifikasi

- Tes terkait: 84/84 lulus (`orderService`, route admin orders, OrdersPanel, webhook Telegram, billing order).
- ESLint file tersentuh: lulus.
- Lokal `/api/health` = 1.6.31. `/checkout` masih menampilkan Rp 199.000.
- POST `/api/admin/orders` tanpa CSRF: 403. Panel workspace meminta login, jadi tombol belum diklik di browser.
- Produksi belum di-deploy. HP masih mengirim webhook ke produksi, jadi uji `matched` menunggu deploy jika owner minta.

## Belum

- Login panel lalu buat order tes di browser.
- Deploy, bayar total tes, cek `matched` / menunggu verifikasi, lalu batalkan. Jangan Aktifkan.
- Commit git belum diminta.
