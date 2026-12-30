# Analisis tombol WA dan bukti refund setelah batal

- **Tanggal:** 2026-12-27 00.32
- **Permintaan owner:** jangan code dulu. Setelah tombol Batalkan di bot dan dashboard, perlu tombol WA + template, dan bukti owner sudah transfer refund?

## Temuan

- Dashboard setelah batal hanya menampilkan alasan dan tombol Buka Kembali. Nomor WA ada di detail, tanpa tombol chat.
- Telegram lokal 1.6.32 setelah batal memberi link WA pembeli, tanpa template Order ID/nominal.
- `cancelOrder` menghapus bukti bayar pembeli di R2.
- Tidak ada catatan refund selesai atau bukti transfer balik.

## Kesimpulan akar

Batal dan refund adalah dua pekerjaan. Tombol WA perlu setelah batal jika uang sudah masuk. Bukti refund perlu sebagai catatan owner, bukan sebagai syarat membatalkan order. Template WA tidak boleh bilang refund sudah dikirim sebelum transfer benar-benar jalan.
