# Diskusi: tombol deploy di QRIS Detect

- **Tanggal:** 2026-12-31
- **Status:** Diskusi saja. Kode tidak diubah.
- **Pemicu:** owner tanya apakah tombol deploy bisa dibuat di aplikasi QRIS Detect.

## Fakta kode

- QRIS Detect hanya POST notifikasi ke `/api/billing/qris-detect`. Route itu `requireOwnerMode` + secret HP. Komentar route: tidak mengaktifkan order.
- `detectQrisPayment()` paling jauh memindah order ke `waiting_verification` dan mengisi `qris_detected_at`. Telegram minta owner cek mutasi dulu.
- `activateOrder()` menandai lunas. Pesan operasional: menunggu deploy lewat portal. Fungsi itu tidak memanggil `deployClient()`.
- Deploy klien hanya lewat portal lokal `PENGELOLA_KLIEN.bat` / `deployClient()`. Butuh Account ID + API Token akun Cloudflare klien, compile OpenNext, beberapa menit. Worker produksi tidak memegang token klien.
- HP tidak bisa compile. Sudah dicatat di diskusi deploy tanpa PC.
- Dari HP, aktivasi sudah ada di Telegram, dua langkah konfirmasi.

## Jawaban

Tombol yang benar-benar men-deploy situs klien dari QRIS Detect tidak layak. Aplikasi HP tidak punya token Cloudflare klien, tidak bisa build, dan secret deteksi tidak boleh naik pangkat menjadi kunci deploy.

Yang bisa di HP: melihat order yang cocok, lalu owner cek mutasi dan Aktifkan di Telegram. Deploy tetap di mesin yang hidup.

## Rekomendasi

Jangan pasang tombol Deploy di QRIS Detect. Jika owner ingin kerja dari HP sampai situs online: siapkan akun Cloudflare klien di portal dulu, Aktifkan dari Telegram, mesin rumah yang hidup men-deploy antrean `activated`. Itu diskusi terpisah dan masih menunggu izin.

## Tidak dikerjakan

Tidak ada perubahan kode APK, route, atau alur aktivasi. Order tes `ORD-20261226-92AFAF` tidak disentuh.
