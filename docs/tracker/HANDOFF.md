# HANDOFF — lanjut kerja tanpa diagnosis ulang

Sesi baru membaca file ini **hanya jika** status di bawah `jalan` atau `tertunda`.
Kalau `diam`, lewati file ini setelah melihat statusnya.

Isi ulang file ini di akhir setiap tugas, dan **segera** jika token hampir habis.

## Status

`tertunda`

## Tugas

Uji deteksi QRIS lulus. Order tes `ORD-20261226-6A4A16` sudah `canceled`.

Produksi Worker masih 1.6.30. Deteksi nominal sudah hidup di versi itu.

Workspace UI tenang masih menunggu cek visual setelah login.

Fix bilah pratinjau device `/preview/os-desktop` selesai lokal; belum commit/deploy.

## Sudah selesai

- Order tes dibuat, dibayar Rp1.781, HP `matched`, lalu dibatalkan owner.
- Pembeli tidak wajib unggah bukti jika deteksi cocok. Unggah tetap cadangan.
- Owner tetap cek mutasi sebelum Aktifkan.

## Langkah berikutnya

1. Deploy 1.6.31 hanya jika owner minta. Tidak wajib agar deteksi pembeli jalan.
2. Deploy berguna jika panel produksi harus punya order tes dan pagar anti-aktivasi tes.
3. Jangan auto-aktifkan. Jangan turunkan harga jual publik.
4. Review owner untuk fix bilah pratinjau device; commit/deploy hanya jika owner minta.

## File tersentuh sesi terakhir

- tracker log batal order tes + index + handoff

## Jangan diulang

- Jangan auto-aktifkan order dari deteksi.
- Jangan tulis nilai `QRIS_DETECT_SECRET` ke log, chat, atau git.
- Jangan aktifkan order tes. Jangan ubah harga publik untuk uji murah.

## Terverifikasi / belum

- Terverifikasi: D1 order tes `canceled`; produksi health 1.6.30.
- Belum: deploy 1.6.31, commit git.
