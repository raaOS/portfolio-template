# Order tes QRIS dibatalkan setelah matched

- **Tanggal:** 2026-12-26 23.38
- **Izin owner:** owner membatalkan sendiri di panel lokal

## Hasil

- D1 produksi: `ORD-20261226-6A4A16` status `canceled`, alasan `hanya test`, `is_test = 1`, `qris_detected_at` tetap terisi.
- Produksi Worker masih 1.6.30. Deteksi sudah lulus tanpa deploy 1.6.31.

## Jawaban operasional

- Deploy tidak wajib untuk memakai deteksi pada pembeli sungguhan. Produksi 1.6.30 sudah mencocokkan nominal.
- Deploy 1.6.31 baru perlu jika panel produksi harus punya tombol order tes dan pagar anti-aktivasi tes.
- Pembeli tidak wajib unggah bukti jika deteksi `matched`. Unggah bukti tetap cadangan jika HP/notifikasi gagal.
- Owner tetap cek mutasi, baru Aktifkan. Tidak ada auto-aktivasi.
