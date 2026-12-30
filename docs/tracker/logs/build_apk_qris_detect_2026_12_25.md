# Build APK QRIS Detect

- **Tanggal:** 2026-12-25
- **Izin owner:** "pasang dan build"
- **Batas:** pasang toolchain di PC owner + susun APK debug. Sideload HP tetap owner.

## Yang dikerjakan

- JDK 17 portable: `%LOCALAPPDATA%\Java\jdk-17` (Microsoft OpenJDK 17.0.21.1). Installer MSI winget menunggu UAC, jadi dipakai zip tanpa admin.
- Android SDK: `%LOCALAPPDATA%\Android\Sdk` — platform 35, build-tools 35.0.0 (Gradle juga menarik 34.0.0), platform-tools.
- Gradle 8.11.1: `%LOCALAPPDATA%\Gradle\gradle-8.11.1`.
- User env: `JAVA_HOME`, `ANDROID_HOME`, `ANDROID_SDK_ROOT`, PATH.
- `assembleDebug` sukses. APK: `android/qris-detect/app/build/outputs/apk/debug/app-debug.apk` (3.469.512 byte).
- Paket `id.makeitbetter.qrisdetect`, minSdk 26, target 35, label QRIS Detect. `apksigner verify` lulus (v2).

## Belum

- HP tidak terhubung (`adb devices` kosong). Sideload, izin notifikasi, isi secret: owner.
- `QRIS_DETECT_SECRET` belum di-set.
- Uji bayar nyata, commit/deploy.
