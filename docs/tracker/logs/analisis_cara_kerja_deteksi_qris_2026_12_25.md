# Analisis: cara kerja deteksi QRIS otomatis

- **Tanggal:** 2026-12-25
- **Jenis:** analisis, tanpa ubah kode
- **Pemicu:** owner tanya cara kerja deteksi otomatis, apakah perlu pasang aplikasi

## Cara kerja

Pembeli tidak pasang aplikasi baru. Mereka tetap scan QRIS dinamis di halaman order.

Yang perlu dipasang ada di sisi owner:

1. HP Android yang menerima notifikasi aplikasi merchant QRIS (GoPay Merchant, DANA Bisnis, BCA merchant, dll.).
2. Aplikasi pendamping di HP yang sama. Tugasnya hanya membaca notifikasi merchant, mengambil nominal, lalu mengirim ke server website.

Alur:

1. Order dibuat, QR dinamis berisi nominal unik, misalnya Rp199.247.
2. Pembeli bayar.
3. Aplikasi merchant memunculkan notifikasi uang masuk.
4. Aplikasi pendamping membaca notifikasi itu, kirim nominal + waktu ke webhook website, dengan secret.
5. Server mencari tepat satu order aktif dengan amount yang sama.
6. Jika ketemu satu: order ditandai "pembayaran terdeteksi", Telegram ke owner.
7. Owner tetap cek mutasi, baru tekan Aktifkan.
8. Jika ketemu 0 atau lebih dari 1: status tidak diubah, owner dikabari untuk cek manual.

HP harus nyala, ada internet, izin baca notifikasi, dan aplikasi merchant tetap menerima notifikasi. iPhone tidak cocok untuk pembaca notifikasi model ini.

Repo ini belum punya aplikasi Android pembaca notifikasi, dan belum punya webhook deteksi QRIS.

## Yang tidak perlu

- Pembeli tidak instal apa pun.
- Tidak perlu payment gateway.
- Website tidak login ke m-banking owner.

## Keputusan yang masih dibutuhkan sebelum bangun

- QRIS merchant dari aplikasi apa.
- Ada HP Android khusus atau tidak.
- Aplikasi pendamping dibuat sendiri, atau pakai APK pihak ketiga setelah direview.
