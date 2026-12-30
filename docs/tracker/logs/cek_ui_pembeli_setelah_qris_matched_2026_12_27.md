# Cek UI pembeli: alur bayar dan status cocok

- **Tanggal:** 2026-12-27 00.05
- **Permintaan owner:** lihat alur bayar dari sisi klien, dan apa yang tampil di HP/PC saat deteksi cocok.

## Yang dicek di layar

- Checkout lokal desktop: struk pesanan, 1 template Rp199.000, catatan kode unik QRIS di halaman bayar.
- Checkout produksi di viewport HP 390px: form sama, total Rp199.000, tombol Pesan nonaktif sebelum syarat dicentang.
- Halaman pesanan produksi tanpa token: `Pesanan Tidak Ditemukan` / `Token akses tidak valid`.
- Bundle produksi `1pjm1e0qplfcd.js` sudah memuat teks `Pembayaran Terdeteksi`, `Menunggu verifikasi admin`, dan `Unggah bukti tetap boleh`. Teks `Order tes deteksi` tidak ada di bundle produksi.

## Yang tidak bisa dibuka

- Struk pembeli status `waiting_verification` + `qris_detected_at` tidak dibuka di browser. Token akses hanya tampil sekali saat order dibuat. Order tes `ORD-20261226-6A4A16` sudah `canceled`.
- Tidak membuat order baru dan tidak membayar.

## Temuan dari kode halaman pesanan

- Setelah checkout, pembeli diarahkan ke `/orders/{id}?token=...`.
- Halaman memuat ulang status tiap 10 detik jika tab terbuka, dan saat tab kembali terlihat.
- Status cocok: badge `Pembayaran Terdeteksi`, banner hijau menunggu verifikasi admin, unggah bukti tetap cadangan.
- QRIS, total bayar, dan form unggah bukti tetap tampil. Countdown berubah jadi `Dibatalkan otomatis dalam`.
- Badge tetap kuning. Situs belum aktif. Aktivasi tetap milik owner.
- Email struk masih menulis: setelah membayar, unggah bukti di halaman itu.

## Risiko UX

- Setelah bayar cocok, layar pembeli masih terlihat seperti belum bayar: QR, total, dan unggah bukti tetap ada.
- Countdown `Dibatalkan otomatis` bisa terbaca seperti ancaman padahal uang sudah terdeteksi.
- Email masih menyuruh unggah bukti.

## Belum

- Cek visual struk cocok di HP/PC sungguhan. Perlu order aktif dengan link token, atau owner buka link struk saat status masih menunggu verifikasi.
- Perubahan copy/UI hanya jika owner minta.
