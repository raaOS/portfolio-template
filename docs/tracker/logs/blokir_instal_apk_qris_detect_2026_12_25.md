# Install APK QRIS Detect ditahan Android/Google

- **Tanggal:** 2026-12-25
- **Laporan owner:** sudah mau install, ditahan/diblokir Android Google.
- **Bukti PC:** `adb devices` kosong. APK debug masih ada. HP tidak bisa dipasangi dari sini.

## Diagnosis

Wajar. APK ini sideload, debug, bukan Play Store, dan meminta akses baca notifikasi. Play Protect sering menahan jenis aplikasi itu.

## Yang owner lakukan di HP

Tergantung teks di layar. Play Protect: Detail selengkapnya → Tetap instal. Sumber tidak dikenal: izinkan Files/Chrome. USB debugging: colok HP supaya dipasang lewat `adb`.

Jangan matikan Play Protect permanen.

## Belum

- Install sungguhan di HP.
- Secret Worker produksi, uji bayar, commit/deploy.
