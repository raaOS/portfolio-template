# Analisis: data CRUD QRIS dan aplikasi Android pembaca notifikasi

- **Tanggal:** 2026-12-25
- **Jenis:** analisis, tanpa ubah kode
- **Pemicu:** owner bilang data QRIS sudah ada di CRUD; HP belum punya aplikasi pembaca notifikasi; tanya apakah AI mau membuatnya

## Data CRUD yang dicek

`GET https://makeitbetter.my.id/api/billing/payment-info` (2026-12-25):

- 1 akun aktif: label `QRIS MIB (ShopeePay / Make it better)`
- `qrisDynamicEnabled`: true
- `isActive`: true
- Gambar: `/r2/platform/payment/qris-mib.jpg`

CRUD menyimpan label, gambar, payload, sakelar dinamis/kode unik. Tidak ada field "aplikasi Android pengirim notifikasi". Label sudah cukup untuk menyimpulkan merchant ShopeePay.

Aplikasi merchant Android yang relevan: **Shopee Partner** (`com.shopeepay.merchant.id`). Payload historis 2026-07-31 juga memuat `ID.CO.SHOPEE.WWW`.

## Aplikasi pembaca notifikasi

Repo ini belum punya proyek Android. Pembaca notifikasi belum ada di HP owner.

Bisa dibuat: aplikasi Android kecil yang hanya membaca notifikasi Shopee Partner, mengambil nominal, mengirim ke webhook website dengan secret. Pembeli tidak memasang apa pun. Owner tetap aktivasi.

Belum dikerjakan. Menunggu izin eksplisit owner untuk mulai bangun. Perlu HP Android + Shopee Partner terpasang, dan contoh teks notifikasi asli saat ada pembayaran.

## Jangan

- Jangan mulai kode Android/webhook sebelum owner bilang buat.
- Jangan auto-aktifkan order.
