# QRIS Detect — pembaca notifikasi Shopee Partner

Aplikasi Android kecil untuk owner. Membaca notifikasi `com.shopeepay.merchant.id`, lalu mengirim judul + teks ke `POST /api/billing/qris-detect`.

Aplikasi ini **tidak** mengaktifkan order. Server hanya menandai pembayaran terdeteksi jika nominal cocok ke tepat satu order aktif.

## Syarat HP

- Android 8+
- Shopee Partner terpasang dan notifikasi nyala
- HP nyala + internet
- Izin akses notifikasi untuk QRIS Detect

## Pasang

Mesin owner sudah punya JDK 17, Android SDK, dan Gradle. Build ulang:

```powershell
cd android/qris-detect
& "$env:LOCALAPPDATA\Gradle\gradle-8.11.1\bin\gradle.bat" assembleDebug
```

APK debug: `app/build/outputs/apk/debug/app-debug.apk`. Pasang ke HP owner (sideload). Bukan Play Store.

## Isi di aplikasi

1. URL webhook: `https://makeitbetter.my.id/api/billing/qris-detect`
2. Secret: nilai `QRIS_DETECT_SECRET` yang sama dengan Worker owner
3. **Simpan pengaturan** — layar harus menulis waktu simpan, URL, dan 4 karakter terakhir secret
4. **Izinkan baca notifikasi** — kotak harus bertuliskan **Aktif** (latar lime), bukan hanya tombol
5. **Tes koneksi** — hanya jalan jika kolom sama dengan yang tersimpan. Paket uji (bukan Shopee). `ignored_package` = URL dan secret diterima server, order tidak diubah. Jika secret salah, hasil memuat pesan server.

Secret jangan ditaruh di pembeli. Endpoint owner-only (`requireOwnerMode`).
