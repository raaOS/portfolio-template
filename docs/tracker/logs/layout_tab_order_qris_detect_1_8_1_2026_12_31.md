# QRIS Detect 1.8.1: layout tab Order dirapikan

- **Tanggal:** 2026-12-31
- **Izin owner:** “rapihkan layout tab order isinya sangat berantakan dan tidak terorganisasi sangant tidak moderend”
- **Versi APK:** 1.8.1 / versionCode 11. Nama file tetap `qris-detect.apk`. `APP_VERSION` situs tetap 1.6.47. Tidak deploy situs.
- **Konteks:** 1.8.0 sudah menambah kasir lengkap + operasi di tab Order, tetapi layarnya menumpuk tombol penuh, filter 2×2, Keluar lebar, tautan browser di layar login, dan form operasi tanpa kelompok.
- **Yang berubah:**
  - Header rapat: judul, email sesi, tombol Keluar kecil. Keluar dan email hanya tampil setelah login.
  - Login di kartu. Kasir/Operasi jadi segmented control.
  - Filter kasir dua baris supaya Dicek / Belum bayar / Kedaluwarsa / Dibatalkan semua terlihat.
  - Kartu order: badge + nominal satu baris, meta dipecah per baris, Aktifkan/Batalkan berdampingan.
  - Operasi dikelompokkan: Ringkasan, Checkout dan cuti, WhatsApp, Kupon. Tautan kerja jadi daftar teks setelah login.
  - Pesan mode cuti yang 404 tidak lagi dobel.
- **Bukti:** `assembleDebug` SUCCESS. `adb install -r` Success di iQOO Z9 5G, versionName 1.8.1. Layar Kasir, Operasi, dan filter Dibatalkan dicek di HP. Ringkasan operasi memuat situs 1.6.40. Mode cuti masih 404 karena route vacation belum di-deploy.
- **Belum dites:** Aktifkan/Batalkan/Buka kembali, jeda checkout, simpan WA, buat kupon. Order tes `ORD-20261226-92AFAF` hanya dilihat di filter Dibatalkan, tidak diubah.
- Telegram tetap cadangan. Token bot tidak ada di APK.
- Belum commit/deploy situs.
