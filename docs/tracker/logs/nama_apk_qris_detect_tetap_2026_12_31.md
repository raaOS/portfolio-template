# Nama APK QRIS Detect dikunci

- **Tanggal:** 2026-12-31
- **Izin owner:** ganti `app-debug.apk` menjadi nama QRIS Detect, dan setiap update namanya tetap sama.
- **Hasil:** Gradle mengeluarkan `qris-detect.apk`. `app-debug.apk` tidak lagi dibuat.
- **Path:** `android/qris-detect/app/build/outputs/apk/debug/qris-detect.apk`
- **Bukti:** `assembleDebug` SUCCESS. Folder debug hanya berisi `qris-detect.apk` + `output-metadata.json`. `aapt dump badging`: paket `id.makeitbetter.qrisdetect`, versionName `1.3.0`, label `QRIS Detect`.
- **Belum:** pasang di HP. HP tidak dicek di sesi ini.
