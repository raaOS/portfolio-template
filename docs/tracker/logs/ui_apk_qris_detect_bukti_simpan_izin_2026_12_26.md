# UI APK QRIS Detect: bukti simpan, izin, kiriman

- **Tanggal:** 2026-12-26
- **Izin owner:** rombak UI/UX APK; bukti simpan & izin; fitur berguna yang kecil
- **Versi APK:** 1.1.0 (`versionCode` 2)

## Masalah

Layar lama satu teks status. Simpan, izin notifikasi, dan hasil webhook tidak punya bukti terpisah. Listener menelan error HTTP.

## Perubahan

- Kotak izin: **Aktif** (lime) vs **Belum diizinkan** (putih + border). Tombol berubah teks.
- Setelah simpan: waktu, URL, 4 karakter terakhir secret. URL non-https atau secret kosong ditolak dengan alasan.
- **Tes koneksi:** paket `id.makeitbetter.qrisdetect.test` (bukan Shopee). `ignored_package` = URL+secret diterima, order tidak diubah.
- **Kiriman terakhir:** tes, notifikasi Shopee, atau dilewati (secret/URL kosong). HTTP + `result`/`message` server, atau gagal jaringan.

## Verifikasi

- `assembleDebug` BUILD SUCCESSFUL. APK: `android/qris-detect/app/build/outputs/apk/debug/app-debug.apk`.
- Belum dipasang/dicek di HP (tidak ada emulator di sesi ini).

## Belum

- Sideload APK 1.1.0, cek visual izin/simpan/tes di HP.
- Uji notifikasi Shopee sungguhan.
- Commit belum diminta.
