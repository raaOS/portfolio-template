# Cek visual struk pembeli setelah deteksi cocok Rp1.843

- **Tanggal:** 2026-12-27 00.12
- **Bukti owner:** screenshot struk, bukti bayar SeaBank, Telegram bot

## Hasil

- Order tes `ORD-20261226-92AFAF`, slug `tes-qris-85c1b1f3`, nominal Rp1.843, `is_test = 1`.
- Bayar Rp1.843 diterima. D1: `waiting_verification`, `qris_detected_at` 2026-12-26T17:08:56.803Z.
- Struk pembeli menampilkan badge `PEMBAYARAN TERDETEKSI` dan banner hijau deteksi QRIS.
- QRIS, total bayar, countdown `Dibatalkan otomatis dalam`, dan form unggah bukti tetap tampil.
- Telegram owner: `Pembayaran QRIS terdeteksi`, plus tombol `Verifikasi & Aktifkan` dan `Batalkan / Refund`.

## Risiko

- Jangan tekan Aktifkan. Order ini tes. Tombol Telegram memanggil webhook produksi 1.6.30 yang belum punya pagar anti-aktivasi tes.
- Batalkan dari panel lokal setelah cek. Jangan unggah bukti untuk uji ini.

## Belum

- Order tes belum dibatalkan.
- Perbaikan UI pembeli hanya jika owner minta.
- Deploy 1.6.31 hanya jika owner minta.
