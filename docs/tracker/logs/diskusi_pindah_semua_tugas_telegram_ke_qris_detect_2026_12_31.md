# Diskusi: pindah semua tugas bot Telegram ke QRIS Detect

- **Tanggal:** 2026-12-31
- **Status:** Diskusi. Kode tidak diubah. Menunggu izin owner.
- **Pemicu:** owner ingin seluruh kerja bot Telegram pindah ke QRIS Detect.

## Inventaris bot Telegram hari ini

Kontrol (menu + perintah):
- Order pending, aktifkan / batalkan / buka kembali (dua langkah)
- Ringkasan omzet
- Harga, kupon (buat + nyala/mati), ganti nomor WA
- Status website
- Mode cuti
- Jeda / nyalakan pembayaran checkout

Alarm (pesan masuk ke chat admin):
- QRIS cocok, telat, atau nominal tanpa order tunggal
- Bukti bayar diunggah / diubah
- Bukti order kedaluwarsa ditolak karena bentrok (butuh refund manual)
- Order dibatalkan otomatis setelah 7 hari
- Tiket kerja setelah order aktif

## Yang sudah ada di QRIS Detect 1.7.0

Tab Order: login owner, daftar `waiting_verification`, Aktifkan/Batalkan dua langkah. Belum ada: buka kembali, lihat bukti, order belum bayar, omzet, kupon, harga, WA, cuti, jeda bayar, status situs, alarm HP.

## Yang ditolak

Jangan menanam `TELEGRAM_BOT_TOKEN` di APK. Token itu bisa dibongkar dari HP. Siapa pun yang memegang token bisa aktifkan order, ubah harga, kupon, cuti, dan jeda bayar.

Jalur yang aman: QRIS Detect memanggil API owner yang sudah ada, setelah login workspace. Secret deteksi tetap hanya untuk webhook.

## Celah jika Telegram dimatikan sekarang

- Alarm server (bukti diunggah, batal otomatis, refund bentrok) tidak sampai ke HP.
- Mode cuti belum punya API admin; hanya webhook Telegram.
- Omzet belum punya API ringkas; panel Order workspace juga tidak menghitung omzet.
- Deploy situs tetap di portal. Aktifkan hanya menandai lunas.

## Rekomendasi

Pindahkan kontrol ke QRIS Detect lewat login owner. Ganti alarm Telegram dengan notifikasi HP. Biarkan bot Telegram hidup sebagai cadangan sampai meja baru terbukti. Jangan matikan webhook Telegram di langkah pertama.

Urutan yang disarankan:
1. Kasir lengkap: alarm HP saat deteksi, daftar order lebih luas, lihat bukti, buka kembali, tiket kerja.
2. Operasi: omzet, harga, kupon, WA, jeda bayar, cuti, status situs. Cuti dan omzet butuh API owner baru, jadi situs perlu deploy.
3. Telegram tetap cadangan. Matikan hanya jika owner minta setelah uji HP.

## Tidak dikerjakan

Tidak ada perubahan APK, webhook Telegram, atau route admin. Order tes `ORD-20261226-92AFAF` tidak disentuh.
