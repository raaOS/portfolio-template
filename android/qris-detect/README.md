# QRIS Detect — pembaca notifikasi Shopee Partner

Aplikasi Android kecil untuk owner. Membaca notifikasi `com.shopeepay.merchant.id`, lalu mengirim judul + teks ke `POST /api/billing/qris-detect`.

Deteksi notifikasi **tidak** mengaktifkan order. Server hanya menandai pembayaran terdeteksi jika nominal cocok ke tepat satu order aktif. Tab **Order** adalah meja owner: kasir (lihat bukti, aktifkan, batalkan, buka kembali) dan operasi (omzet, kupon, WA, jeda bayar, cuti, status situs). Login owner wajib. Konfirmasi dua langkah. Secret deteksi tidak dipakai untuk itu. Token bot Telegram tidak ada di aplikasi. Telegram tetap cadangan.

Versi sekarang: **1.8.1**. Aplikasi memakai lima tab bawah: **Status**, **Order**, **Webhook**, **Riwayat**, dan **Pengaturan**.

## Syarat HP

- Android 8+
- Shopee Partner terpasang dan notifikasi nyala
- HP nyala + internet
- Izin akses notifikasi untuk QRIS Detect
- Baterai tidak dibatasi. Di iQOO, izinkan juga mulai otomatis
- Notifikasi penjaga boleh tampil, supaya pembaca tidak mudah dimatikan

## Pasang

Mesin owner sudah punya JDK 17, Android SDK, dan Gradle. Build ulang:

```powershell
cd android/qris-detect
& "$env:LOCALAPPDATA\Gradle\gradle-8.11.1\bin\gradle.bat" assembleDebug
```

APK: `app/build/outputs/apk/debug/qris-detect.apk`. Nama file ini tetap sama setiap build ulang. Pasang ke HP owner (sideload). Bukan Play Store.

## Isi di aplikasi

1. URL webhook: `https://makeitbetter.my.id/api/billing/qris-detect`
2. Secret: nilai `QRIS_DETECT_SECRET` yang sama dengan Worker owner
3. **Simpan pengaturan** — layar harus menulis waktu simpan, URL, dan 4 karakter terakhir secret
4. Tab **Status** — kartu izin harus **Aktif**, kartu baterai **Tidak dibatasi**. Chip kanan atas **Aktif** jika keduanya siap.
5. Tab **Pengaturan** — baris izin, baterai, dan mulai otomatis membuka pengaturan Android yang sama.
6. **Tes koneksi** di tab Webhook — hanya jalan jika kolom sama dengan yang tersimpan. Paket uji (bukan Shopee). Layar menulis **Tes diterima, order tidak diubah** jika URL dan secret benar. Jika secret salah, hasil memuat pesan server.
7. Hasil deteksi di layar memakai bahasa Indonesia: **Cocok ke satu order**, **Tidak ada order yang cocok**, **Nominal bentrok**, **Order sudah kedaluwarsa**, **Nominal tidak terbaca**. Jika server mengirim nominal dan nomor order, keduanya ikut tampil. Kode internal server (`matched`, `unmatched`) tidak diubah.
8. Jika kiriman gagal karena jaringan atau server, notifikasi masuk antrean dan dikirim ulang. Tombol **Kirim ulang sekarang** muncul di tab Status selama antrean belum kosong. Tab Riwayat menampilkan sampai 30 kiriman, bisa dicari dan disaring. Nominal tampil tebal di chip lime. Angka aktivitas hari ini dihitung dari riwayat HP, bukan angka contoh.
9. Tab **Order** — masuk dengan email/password workspace owner. Mode **Kasir**: filter Dicek / Belum bayar / Kedaluwarsa / Dibatalkan, lihat bukti, **Aktifkan** / **Batalkan** / **Buka kembali** dengan ketukan kedua. Order tes tidak bisa diaktifkan. Setelah aktif, tiket kerja tampil. Deploy situs tetap di portal. Mode **Operasi**: omzet, status situs, jeda checkout, mode cuti, nomor WA, kupon. Mode cuti butuh situs yang sudah memuat `/api/admin/vacation`. Alarm HP muncul saat deteksi QRIS cocok/telat/bentrok, dan saat order baru masuk antrean verifikasi jika sudah login. Tombol Cloudflare dan GitHub membuka Chrome, bukan WebView. Workflow GitHub Actions belum siap untuk deploy dari HP. Telegram tetap cadangan.

Secret jangan ditaruh di pembeli. Endpoint owner-only (`requireOwnerMode`).
