# HANDOFF — lanjut kerja tanpa diagnosis ulang

Sesi baru membaca file ini **hanya jika** status di bawah `jalan` atau `tertunda`.
Kalau `diam`, lewati file ini setelah melihat statusnya.

Isi ulang file ini di akhir setiap tugas, dan **segera** jika token hampir habis.

## Status

`diam`

## Tugas

Tidak ada tugas terputus.

Order tes `ORD-20261226-92AFAF` Rp1.843 masih `waiting_verification`. Jangan aktifkan. Jangan batalkan kecuali owner minta.

## Langkah berikutnya

Tidak ada. Tunggu owner.

## Jangan diulang

- Jangan tumpuk gambar dinding, screenshot HTML, dan iframe saat copot.
- Jangan 5 iframe Live Web sekaligus.
- Jangan biarkan gambar dinding yang sama tampil di belakang Live Web.
- Jangan taruh kartu yang sudah membesar di sumbu kamera; `originY` 63 membuatnya terlalu ke bawah.
- Jangan taruh kartu yang sudah membesar di pusat layar. Header Live Web membuat area demo lebih rendah; kartu harus mendarat di kotak demo.
- Jangan regangkan gambar 16:9 agar sama dengan jendela Live Web yang penuh atau berisi header.
- Jangan buka Info otomatis saat Live Web spiral muncul. Jangan biarkan Info mengecilkan area demo.
- Jangan muat iframe Live Web di tengah animasi copot. Jangan hitung ulang dinding dan semua kartu tiap frame saat gambar sedang terbang.
- Jangan sembunyikan kanvas sebelum crossfade Live Web selesai. Jangan potong langsung dari gambar diam ke Live Web, kecuali `prefers-reduced-motion`.
- Jangan sembunyikan seluruh kanvas spiral saat Live Web terbuka. Lorong dan dinding harus tetap tampil di belakang jendela. Sembunyikan hanya gambar template yang dibuka.

## Terverifikasi / belum

- Live Web spiral: lorong dan dinding tetap tampil di belakang jendela. Desktop 1920×1080: kanvas visible, tepi kanan menampilkan dinding dan kartu lain. HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam ke Live Web crossfade 280 ms. Desktop: fade ~1738–1997 ms, kanvas tampil selama fade. HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam mendarat di kotak demo Live Web. Desktop 1920×1080: tepi atas gambar 59, area demo atas 59, pusat demo 960.5×560. HP dicek. Belum commit/deploy.
- Copot lorong: selama ~860ms gambar terbang, frame ~8–9ms, iframe belum dimuat. Live Web terbuka setelah gambar diam. Desktop + HP dicek. Belum commit/deploy.
- Live Web spiral terbuka dengan Info tertutup. Info terbuka tanpa mengubah ukuran demo. Desktop + HP dicek. Belum commit/deploy.
