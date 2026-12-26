# Fitur: deteksi QRIS otomatis dari notifikasi Shopee Partner

- **Tanggal:** 2026-12-25
- **Versi kode:** 1.6.30
- **Izin owner:** "buat"
- **Batas:** deteksi otomatis, aktivasi tetap owner. Tidak auto-deploy.

## Yang dikerjakan

- Webhook `POST /api/billing/qris-detect` owner-only, secret `QRIS_DETECT_SECRET`, CSRF dilonggarkan karena pemanggil aplikasi Android.
- Parser nominal dari teks notifikasi. Nama pengirim tidak dipakai.
- Cocokkan nominal ke tepat satu order aktif. Jika ada order expired dengan nominal sama → ambigu, status tidak diubah.
- Order pending yang cocok pindah ke `waiting_verification` + `qris_detected_at`. Tidak jadi `activated`.
- Aktivasi boleh tanpa bukti unggah jika deteksi ada. Owner tetap wajib cek mutasi.
- Sumber aplikasi Android: `android/qris-detect` (Shopee Partner `com.shopeepay.merchant.id`).

## Verifikasi

- vitest tertarget: parser, service, route, activate, CSRF, OrdersPanel, order page, constants — lulus.
- `tsc --noEmit` 0. `npm run lint` 0.
- Lokal `POST /api/billing/qris-detect` tanpa secret → 503.
- Checkout lokal masih tampil. `/api/health` lokal = 1.6.30.
- APK belum disusun: JDK dan Android SDK tidak ada di mesin ini.
- Banner deteksi di halaman order/panel belum dicek dengan order sungguhan.

## Belum

- Set `QRIS_DETECT_SECRET` di `.env.local` + Worker secret produksi.
- Build/sideload APK, izin notifikasi, HP Android + Shopee Partner.
- Uji bayar nyata Rp kecil.
- Commit/deploy.
