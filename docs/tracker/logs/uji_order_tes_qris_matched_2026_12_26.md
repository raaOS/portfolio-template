# Uji order tes QRIS: matched Rp1.781

- **Tanggal:** 2026-12-26 23.35
- **Bukti owner:** screenshot panel Order & Pembayaran + QRIS Detect di HP

## Hasil

- Order tes `ORD-20261226-6A4A16`, slug `tes-qris-b4e85095`, nominal Rp1.781, `is_test = 1`.
- Panel lokal menampilkan badge Tes dan tidak menampilkan Aktifkan. Screenshot owner masih status Menunggu Pembayaran; itu sebelum Segarkan.
- HP mengirim notifikasi Shopee Partner Rp1.781 ke webhook produksi. HTTP 200, `matched`.
- D1 produksi: status `waiting_verification`, `qris_detected_at` 2026-12-26T16:33:41.542Z.
- Event deteksi terbaru: `matched` untuk order itu.
- Produksi Worker masih 1.6.30. Pencocokan nominal sudah ada di versi itu. Panel lokal menulis ke D1 produksi yang sama.

## Risiko

- Panel/API produksi 1.6.30 belum menolak aktivasi order tes. Jangan buka produksi lalu tekan Aktifkan.
- Batalkan order tes dari panel lokal setelah cek mutasi.

## Belum

- Owner membatalkan order tes.
- Deploy 1.6.31 jika owner minta, supaya pagar aktivasi ikut hidup di produksi.
- Commit git belum diminta.
