# Bugfix APK QRIS Detect 1.2.0

- **Tanggal:** 2026-12-26
- **Izin owner:** "fix semua"
- **HP:** vivo I2218, USB debugging

## Yang diperbaiki

- Judul tidak lagi masuk status bar (inset system bars + cutout + keyboard).
- Kolom URL membungkus, URL utuh terbaca.
- Pesan gagal server (`error`) ikut tampil, bukan hanya `HTTP nnn`.
- Tes koneksi ditahan jika kolom berbeda dari yang tersimpan.
- Pengaturan lama tanpa `saved_at` dianggap sudah tersimpan jika URL+secret ada.
- Instrumentasi debug dihapus dari APK.

## Verifikasi HP

- versionName 1.2.0. Screenshot: judul `QRIS Detect` terlihat, URL utuh, izin Aktif.
- Tes koneksi: `HTTP 200 · ignored_package` (23.01).
- URL diubah tanpa Simpan: `Tes ditahan. Simpan dulu. Kolom berbeda dari yang tersimpan.`
- Prefs URL tetap yang tersimpan setelah aplikasi dibuka ulang.

## Belum

- Uji secret salah di HP (sengaja tidak mengubah secret owner).
- Uji bayar Shopee sungguhan.
- Commit belum diminta.
