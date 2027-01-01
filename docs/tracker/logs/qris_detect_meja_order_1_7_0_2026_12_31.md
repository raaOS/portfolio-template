# QRIS Detect 1.7.0: meja order + Custom Tabs

- **Tanggal:** 2026-12-31
- **Izin owner:** “lakukan” setelah diskusi gabung kerja Telegram/Cloudflare ke QRIS Detect.
- **Versi APK:** 1.7.0 / versionCode 9. Nama file tetap `qris-detect.apk`. `APP_VERSION` situs tetap 1.6.46. Tidak deploy situs.
- **Yang berubah:**
  - Tab **Order**: login owner ke `/api/auth/login`, daftar `waiting_verification` dari `/api/admin/orders`, Aktifkan/Batalkan dua langkah + CSRF.
  - Secret deteksi tetap hanya untuk webhook. Bot Telegram tidak dipindah ke APK.
  - Order tes: tombol Aktifkan dikunci. Server tetap menolak aktivasi tes.
  - Tombol Cloudflare membuka Chrome Custom Tab. Tombol GitHub membuka halaman workflow; di HP ini masuk aplikasi GitHub.
  - Tidak ada WebView Cloudflare. Tidak ada tombol deploy di aplikasi.
- **Bukti:** `assembleDebug` SUCCESS. `aapt`: versionName `1.7.0`. `adb install -r` Success. Tab Order tampil: form login, tiga tombol browser. Custom Tab Cloudflare memuat `dash.cloudflare.com` + CAPTCHA. GitHub menampilkan workflow `Pengelola Klien` + `RUN WORKFLOW`. Produksi `GET /api/auth/check-auth` 200; `GET /api/admin/orders` tanpa sesi 401.
- **Belum dites:** login owner sungguhan, daftar order setelah login, Aktifkan/Batalkan. Tidak dicoba supaya tidak mengunci login (batas 3 gagal) dan tidak menyentuh order tes `ORD-20261226-92AFAF`. Workflow GitHub tidak dijalankan.
- Belum commit/deploy situs.
