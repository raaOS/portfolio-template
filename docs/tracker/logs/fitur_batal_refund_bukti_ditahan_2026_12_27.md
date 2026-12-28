# Fitur batal dan refund dicatat terpisah

- **Tanggal:** 2026-12-27 00.50
- **Izin owner:** `kerjakan` setelah keputusan unggah bukti refund, rename file, dan tahan bukti bayar sampai refund selesai

## Perubahan

- Batalkan order hanya menutup pesanan. Uang tidak dikembalikan otomatis.
- Jika ada jejak bayar (`waiting_verification`, bukti bayar, atau `qris_detected_at`), bukti ditahan dan `refund_required = 1`.
- File R2 dinamai `pembayaran_ORD-...ext` dan `refund_ORD-...ext`. Unggah ulang memakai `_2`, `_3`. Nama asli pembeli tidak dipakai.
- Struk batal menampilkan Chat Admin dengan Order ID dan nominal total unik.
- Dashboard: badge refund belum selesai/selesai, tombol Chat WA, unggah bukti refund. Buka Kembali disembunyikan jika refund sudah selesai.
- Telegram setelah batal memakai template WA yang sama, tanpa mengklaim dana sudah dikembalikan.
- Refund ditandai selesai hanya setelah bukti transfer balik diunggah. Setelah itu bukti bayar pembeli dibersihkan; bukti refund tetap ada.
- Email batal manual dikirim jika pembayaran kemungkinan sudah masuk. Order tes tidak dikirimi email.
- `APP_VERSION` dan changelog: 1.6.33.

## Verifikasi

- Tes penuh: 1973/1973 PASS.
- `tsc --noEmit`: 0 error.
- `eslint src`: 0 error.
- Lokal `/api/health` = 1.6.33.
- Struk tes `ORD-20261226-92AFAF` masih `waiting_verification`. Chat Admin sekarang memuat Order ID dan nominal Rp 1.843. Order tidak dibatalkan.
- Panel Order & Pembayaran belum dicek visual: browser agent tertahan di login workspace.

## Belum

- Deploy hanya jika owner minta. Produksi masih 1.6.30.
- Jangan aktifkan order tes. Batalkan hanya jika owner minta.
