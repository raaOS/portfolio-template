# Fix teks batal Telegram: bukan refund otomatis

- **Tanggal:** 2026-12-27 00.20
- **Izin owner:** minta perbaikan teks refund dan alasan Telegram

## Perubahan

- Tombol Telegram: `Batalkan Order`, bukan `Batalkan / Refund`.
- Konfirmasi: batal hanya mengubah status order. Uang tidak dikembalikan otomatis. Jika sudah bayar, transfer balik manual.
- Setelah batal: `STATUS: CANCELED` plus catatan uang tidak dikembalikan otomatis.
- `cancelOrder` dari Telegram menulis alasan: dibatalkan admin via Telegram; jika pembayaran sudah masuk, pengembalian dana dilakukan manual.
- Alasan default tanpa teks menjadi `Dibatalkan oleh Admin`, tidak lagi menuduh bukti/mutasi tidak valid.
- `APP_VERSION` dan changelog: 1.6.32.

## Verifikasi

- Tes terarah webhook Telegram, QRIS detect, order service, admin orders, health: 95/95 PASS.
- `tsc --noEmit`: 0 error.
- `eslint src`: 0 error.
- Full vitest pertama: 1960/1961, 1 timeout `MagazineEditor` tidak terkait. Ulang file itu: 6/6 PASS.
- Lokal `/api/health` = 1.6.32.
- Produksi masih 1.6.30. Teks Telegram live belum berubah sampai deploy.

## Belum

- Deploy 1.6.32 hanya jika owner minta.
- Order tes `ORD-20261226-92AFAF` belum dibatalkan.
- Cek visual tombol Telegram live belum, karena webhook produksi belum di-deploy.
