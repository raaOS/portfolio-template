# Diskusi: detail alur Telegram setelah aktivasi

- **Tanggal:** 2027-01-01
- **Status:** Diskusi saja. Kode tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner mencocokkan bayangan alur: notif order → aktivasi → alias → link Cloudflare → token → tautan sekali pakai → progress → tombol WA.

## Yang sudah benar di bayangan owner

- Notif Telegram sudah punya detail order + tombol Verifikasi & Aktifkan / Batalkan.
- Setelah aktif, bot bisa menuntun alias, tautan daftar Cloudflare, simpan token, progress, lalu tombol WA template.

## Yang perlu digeser

- Aktivasi hari ini dua langkah, dan wajib cek mutasi dulu.
- Tautan simpan token jangan muncul bersamaan dengan link daftar Cloudflare. Token belum ada sebelum akun jadi.
- Bot tidak bisa membuat akun Cloudflare atau token; CAPTCHA dan dashboard tetap owner.
- Cloudflare tidak memberi sinyal otomatis "akun berhasil". Owner menekan "Akun sudah jadi".
- Progress di Telegram = pesan yang diedit per tahap, bukan animasi.
- Setelah WA serah terima, masih ada aktivasi R2 klien + Selesaikan Setup jika media pending.
- Password admin jangan masuk log GitHub; hanya chat owner + tombol WA.

## Tidak dikerjakan

Tidak ada perubahan kode. Order tes tidak disentuh.
