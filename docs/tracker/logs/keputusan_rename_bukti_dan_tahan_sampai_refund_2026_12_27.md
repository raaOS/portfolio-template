# Keputusan: rename bukti dan tahan sampai refund selesai

- **Tanggal:** 2026-12-27 00.38
- **Owner:** bukti refund diunggah; bukti bayar ditahan sampai refund selesai; tanya rename file.

## Nama file sekarang

- Upload pembeli disimpan sebagai `orders/{orderId}/proof-{timestamp}-{acak}.{ext}`.
- Nama asli dari HP dibuang. Itu sudah benar untuk keamanan, tetapi unduhan tidak rapi.

## Keputusan owner

- Bukti refund diunggah.
- Bukti bayar pembeli ditahan sampai refund selesai.

## Catatan

- Rename perlu, di server, tanpa spasi: `pembayaran_ORD-....jpg` dan `refund_ORD-....jpg`.
- Pencarian dashboard tetap dari data order, bukan dari nama file.
- Belum code.
