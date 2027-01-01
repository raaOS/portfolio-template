# Upgrade QRIS Detect 1.4.0

- **Tanggal:** 2026-12-31
- **Izin owner:** buat 3 fitur (antrean kirim ulang, riwayat, peringatan baterai) dan tambah fitur lain sekalian.
- **Versi APK:** 1.4.0 / versionCode 6. Nama file tetap `qris-detect.apk`. `APP_VERSION` situs tetap 1.6.46.
- **Yang ditambah:**
  - Antrean lokal jika kiriman gagal jaringan/5xx/429. Kirim ulang otomatis, plus tombol **Kirim ulang sekarang**.
  - Riwayat 12 kiriman terakhir.
  - Kotak baterai + tombol izinkan jalan di latar.
  - Nominal dan nomor order dari balasan server.
  - Kirim ulang saat aplikasi dibuka, pembaca tersambung lagi, dan HP nyala ulang.
  - Notifikasi jaga `QRIS Detect menjaga pembayaran`.
  - Sambung ulang pembaca jika Android memutus.
- **Tidak ditambah:** aktivasi order dari HP, baca notifikasi selain Shopee Partner.
- **Bukti:** `assembleDebug` SUCCESS. `aapt`: paket `id.makeitbetter.qrisdetect`, versionName `1.4.0`. `adb install -r` Success. Listener tetap terdaftar. `QrisGuardService` foreground, notifikasi jaga tampil. Hierarki view memuat panel baterai, riwayat, dan antrean tersembunyi saat kosong.
- **Belum dicek visual:** HP terkunci saat pemasangan. Owner perlu buka kunci, lihat kotak baterai, lalu ketuk **Izinkan jalan di latar**. Di iQOO, izinkan juga mulai otomatis.
- Belum commit/deploy. Order tes `ORD-20261226-92AFAF` tidak disentuh.
