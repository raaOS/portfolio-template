# Diskusi: unggah bukti muncul setelah deteksi QRIS

- **Tanggal:** 2026-12-31
- **Status:** Diskusi saja. Kode dan copy tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner setuju arah "jika deteksi tidak masuk dalam beberapa menit, baru muncul unggah foto, satu tombol dari galeri", dan minta penilaian independen.

## Fakta kode yang dipakai

- Halaman order `src/app/orders/[orderId]/page.tsx` masih menampilkan unggah file + tempel URL saat `pending_payment`. Polling status tiap 10 detik, plus fetch saat tab kembali terlihat.
- Copy tahap `bayar` di `orderReceiptStage.ts` sudah bilang tunggu struk berikutnya. Form unggah di bawahnya masih terbuka, jadi pembeli tetap merasa wajib unggah.
- Deteksi QRIS: notifikasi Shopee Partner → `waiting_verification` + `qris_detected_at`. Tidak auto-aktivasi. Uji 2026-12-26 `matched` Rp1.781. Latensi produksi tidak diukur di sesi ini.
- Jika `waiting_verification`, unggah sudah dilipat jadi cadangan.
- Blok transfer bank hanya tampil jika rekening diisi. Jika rekening tampil, deteksi QRIS tidak akan pernah cocok untuk pembayar bank.

## Penilaian

Arah "jalur bahagia tanpa unggah" tepat. Pemicu "tunggu beberapa menit" kurang tepat: jam di halaman tidak tahu kapan pembeli benar-benar scan, dan deteksi bergantung HP owner.

Rekomendasi: default tunggu deteksi. Cadangan muncul saat pembeli menekan "Sudah bayar, status belum berubah", lalu satu tombol galeri. Order `expired` tetap menampilkan unggah langsung. WhatsApp tetap bantuan.

## Tidak dikerjakan

Tidak ada perubahan UI, copy, atau alur. Order tes `ORD-20261226-92AFAF` tidak disentuh.
