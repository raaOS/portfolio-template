# Audit alur batal/refund order

- **Tanggal:** 2026-12-27 00.15
- **Permintaan owner:** apa yang terjadi saat Batalkan/Refund, dan apakah flownya sudah benar.

## Status order tes saat dicek

- `ORD-20261226-92AFAF` masih `waiting_verification`, Rp1.843, `is_test = 1`, bukti belum diunggah.
- Belum dibatalkan. Audit ini tidak mengubah status.

## Yang terjadi jika dibatalkan

- `cancelOrder` mengubah status jadi `canceled`, menulis alasan, mengosongkan `payment_proof_url`, menghapus file bukti di R2 jika ada, melepas kupon jika ada.
- Nominal dan token akses tetap, supaya struk pembeli masih bisa dibuka.
- Order `activated` atau `activating` ditolak.
- Uang di Shopee/rekening **tidak** dikembalikan otomatis. Refund adalah transfer manual owner.
- Pembatalan manual tidak mengirim email ke pembeli. Email hanya ada untuk batal otomatis 7 hari.
- Telegram menulis `CANCELED / REFUNDED` dan memberi link WA untuk transfer balik.

## Yang sudah benar

- Batal dari panel lokal dan Telegram memakai `cancelOrder` yang sama.
- Telegram batal dua langkah.
- Update status atomik; race dengan aktivasi ditolak.
- Order tes sebelumnya `ORD-20261226-6A4A16` sudah pernah dibatalkan dengan alasan `hanya test`.

## Celah

- Tombol dan pesan Telegram menyebut refund, padahal sistem hanya membatalkan order.
- Batal dari Telegram tidak meminta alasan, jadi struk pembeli memakai alasan default soal bukti/mutasi tidak valid.
- Order tes yang sudah dibayar, jika dibatalkan dari Telegram, struk bisa menampilkan alasan default itu.
- Setelah batal, order bisa dibuka kembali. Panel lokal menyembunyikan Aktifkan untuk order tes; produksi 1.6.30 belum.

## Rekomendasi

- Untuk order tes ini: batalkan dari panel lokal, alasan `hanya test`. Jangan Aktifkan. Jangan Buka Kembali kecuali sedang menguji reopen.
- Uang Rp1.843 tetap di merchant sampai owner memindahkan sendiri.
- Perbaikan copy refund/alasan Telegram hanya jika owner minta.
