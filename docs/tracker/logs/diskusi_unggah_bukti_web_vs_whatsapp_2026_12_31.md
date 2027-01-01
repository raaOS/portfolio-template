# Diskusi unggah bukti: web vs WhatsApp

- **Tanggal:** 2026-12-31
- **Status:** Diskusi saja. Kode dan copy tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner bertanya apakah unggah bukti dari sisi klien merepotkan, dan apakah lebih baik kirim bukti di chat WA atau di web.

## Kesimpulan

Unggah web tidak merepotkan jika hanya pilih foto dari galeri. Jalur utama tetap web. WhatsApp untuk bantuan, bukan konfirmasi bayar. Bukti di kedua saluran tetap bukan pelunasan; yang sah adalah mutasi.

Halaman order saat ini masih menampilkan unggah file + tempel URL + tombol WA. Jika status sudah `waiting_verification`, unggah hanya cadangan. Deteksi QRIS bisa memindah order tanpa unggah.

## Rekomendasi yang menunggu izin

- Jika deteksi QRIS belum ada, tampilkan unggah foto sebagai satu aksi.
- Sembunyikan tempel URL dari jalur utama HP.
- WhatsApp tetap untuk kendala, tautan hilang, atau bayar telat.

## Tidak dikerjakan

Tidak ada perubahan UI, copy, atau alur. Order tes `ORD-20261226-92AFAF` tidak disentuh.
