# HANDOFF — lanjut kerja tanpa diagnosis ulang

Sesi baru membaca file ini **hanya jika** status di bawah `jalan` atau `tertunda`.
Kalau `diam`, lewati file ini setelah melihat statusnya.

Isi ulang file ini di akhir setiap tugas, dan **segera** jika token hampir habis.

## Status

`diam`

## Tugas

Tidak ada tugas terputus.

Produksi 1.6.40 sudah live. Homepage memakai Spiral Museum Ramp. Dinding desktop memutar 3 rekaman Video Hero; HP tetap poster. Klik ikon di dalam Live Web OS Desktop tidak lagi membuka demo lain. Empat commit lokal belum di-push.

Opsi 1 jeda copot lorong sudah live. Recheck 2026-12-28: belum paling baik. Spatial Gallery masih bisa hitam karena Live Web spiral menganggap iframe siap di `onLoad`. Kode recheck tidak diubah.

Order tes `ORD-20261226-92AFAF` Rp1.843 masih `waiting_verification`. Jangan aktifkan. Jangan batalkan kecuali owner minta.

## Langkah berikutnya

Tunggu owner. Push git belum diminta. Jika owner setuju, tahan gambar mendarat sampai syarat siap `MagazineShowcase` terpenuhi, baru crossfade. Jangan muat iframe di tengah angkat.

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
- Jangan biarkan kartu dinding tetap bisa diklik saat Live Web terbuka. Kartu memasang visibility dan z-index inline, jadi harus dipaksa di CSS.

## Terverifikasi / belum

- Live Web spiral: lorong dan dinding tetap tampil di belakang jendela. Desktop 1920×1080: kanvas visible, tepi kanan menampilkan dinding dan kartu lain. HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam ke Live Web crossfade 280 ms. Desktop: fade ~1738–1997 ms, kanvas tampil selama fade. HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam mendarat di kotak demo Live Web. Desktop 1920×1080: tepi atas gambar 59, area demo atas 59, pusat demo 960.5×560. HP dicek. Belum commit/deploy.
- Copot lorong: selama ~860ms gambar terbang, frame ~8–9ms, iframe belum dimuat. Live Web terbuka setelah gambar diam. Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: jendela Live Web tampil ~875 ms setelah klik desktop; iframe masih transparan sampai load. Desktop + HP dicek. Belum commit/deploy.
- Recheck 2026-12-28: Spatial Gallery desktop settle 2072 ms, penanda hilang 2664 ms, kotak demo sempat hitam. LeafThrough HP: `onLoad` 1760 ms tanpa penanda, penanda hilang 1958 ms. Kode tidak diubah.
- Live Web spiral terbuka dengan Info tertutup. Info terbuka tanpa mengubah ukuran demo. Desktop + HP dicek. Belum commit/deploy.
- Video dinding spiral: desktop 1920×1080 memutar 3 rekaman; HP 390×844 tetap poster. Live Web OS Desktop: klik ikon proyek tetap di OS Desktop. Sudah commit dan deploy 1.6.40.
- Deploy 2026-12-29: health 1.6.40, homepage spiral 200, checkout 200. Worker `063c1f63-472a-4314-95cc-d184ed1ac002`. Commit belum di-push.
