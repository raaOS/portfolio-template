# Review APK QRIS Detect 1.1.0 setelah rombak UI

- **Tanggal:** 2026-12-26
- **Jenis:** review kode, tanpa ubah fitur
- **Batas:** tidak ada HP/emulator. Visual layar **belum** dilihat.

## Yang sudah benar

- Bukti izin, simpan, tes koneksi, kiriman terakhir: niatnya tepat.
- Tes memakai paket `id.makeitbetter.qrisdetect.test` → server `ignored_package`, order tidak diubah.
- Tidak ada auto-aktivasi.

## Celah kode (belum dibuktikan di HP)

1. URL default tampil di kolom, tetapi listener membaca prefs kosong sampai Simpan. `MainActivity.kt` ~54 vs `QrisNotificationListener.kt` ~23–33.
2. Gagal 401/503/404: UI hanya `HTTP nnn` karena parser tidak membaca field `error`. `QrisWebhook.kt` ~20–27, `route.ts` ~36–42.
3. Tes koneksi memakai prefs tersimpan, bukan isi kolom yang baru diketik. `MainActivity.kt` ~140–141.
4. `targetSdk` 35 tanpa inset status/nav/keyboard. Bisa menutupi judul atau kolom. Belum dicek visual.
5. Tombol AppCompat + shape kustom: tampilan aktual belum dicek.

## Visual

Detector unslop: 14 file, 0 hit. Itu bukan bukti layar bersih. Palet toko (kotak 1.5px + lime) dipasang ke aplikasi Android owner; kesan slop/asli hanya bisa dinilai dari screenshot HP.

## Belum

- Sideload, screenshot, tes koneksi live, notifikasi Shopee.
- Perbaikan kode: menunggu izin owner + bukti runtime.
