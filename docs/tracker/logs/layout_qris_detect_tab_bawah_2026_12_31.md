# Layout QRIS Detect tab bawah 1.5.0

- **Tanggal:** 2026-12-31
- **Izin owner:** opsi 3, tab bawah Status / Riwayat / Pengaturan. Riwayat dirapikan. Nominal tebal dan berwarna.
- **Versi APK:** 1.5.0 / versionCode 7. Nama file tetap `qris-detect.apk`. `APP_VERSION` situs tetap 1.6.46.
- **Yang berubah:**
  - Bilah navigasi bawah Material: Status, Riwayat, Pengaturan.
  - Tab Status: kesiapan, izin, baterai, antrean, kiriman terakhir dengan nominal di chip lime.
  - Tab Riwayat: daftar sampai 30 kiriman. Tiap baris punya nominal tebal, hasil, waktu, nomor order, cuplikan.
  - Tab Pengaturan: URL, secret, simpan, tes.
  - Tampilan `null` pada hasil tes lama dibersihkan di parser tampilan.
- **Bukti:** `assembleDebug` SUCCESS. `aapt`: versionName `1.5.0`. `adb install -r` Success. Hierarki view: `pageStatus` tampil, `pageHistory`/`pageSettings` tersembunyi, `BottomNavigationView` berisi `nav_status`, `nav_history`, `nav_settings`.
- **Belum dicek visual:** HP terkunci sidik jari setelah pemasangan. Owner perlu buka kunci, ketuk tiga tab, dan cek nominal di Riwayat.
- Belum commit/deploy.
