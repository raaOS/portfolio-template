# Unggah cadangan halaman order + bahasa/layout QRIS Detect

- **Tanggal:** 2026-12-31
- **Versi:** 1.6.46 lokal. APK QRIS Detect 1.3.0. Belum commit/deploy. APK belum dipasang di HP.
- **Izin owner:** rapikan unggah sesuai rekomendasi cadangan; ganti bahasa `matched`/`unmatched` di QRIS Detect; ubah layout aplikasi, warna tetap.

## Hasil

- Halaman order `pending_payment` menunggu deteksi. Unggah muncul setelah **Sudah bayar, status belum berubah**. Satu tombol **Pilih foto dari galeri**, cuplikan, lalu **Kirim foto bukti**. Tempel URL ada di **Pakai tautan gambar**. Order `expired` langsung menampilkan unggah. `waiting_verification` tetap cadangan terlipat.
- Email struk, template WA, playbook, dan syarat ketentuan diselaraskan.
- QRIS Detect menampilkan hasil dalam bahasa Indonesia. Kode API `matched`/`unmatched` tidak diubah. Layout kartu membulat, tanpa bingkai hitam 1.5dp. Warna cobalt/lime/ink tetap.
- Order tes `ORD-20261226-92AFAF` tidak disentuh. Checkout produksi tidak di-POST.

## Bukti

- Tes terkait halaman order, tahap struk, orderService, syarat, versi: PASS.
- `npx tsc --noEmit` 0 error. ESLint file tersentuh bersih.
- `npm test` 2043/2044 PASS. 1 gagal lama/tidak terkait di `spiral-hero.test.tsx`.
- `/api/health` lokal 1.6.46. `/syarat-ketentuan` lokal menampilkan batas 12 jam dan unggah hanya jika status belum berubah.
- Gradle `assembleDebug` SUCCESS. APK: `android/qris-detect/app/build/outputs/apk/debug/app-debug.apk`.
- HP tidak terhubung (`adb devices` kosong), jadi layar Android baru belum dicek di perangkat.
- Halaman order pending sungguhan tidak dibuka di browser: membuat checkout akan menulis D1, dan panel order minta login.

## Belum

- Pasang APK 1.3.0 di HP owner.
- Commit/deploy jika owner minta.
- Turnstile produksi masih perlu dipasang.
