# Analisis: supaya buka Live Web lorong terlihat natural

- **Tanggal:** 2026-12-27
- **Status:** Jawaban analisis. Kode tidak diubah. Menunggu keputusan owner.

## Pertanyaan owner

Bagaimana supaya efek terlihat natural. Owner menilai bentuk dan efek sekarang jelek dan kaku.

## Kenapa kaku

Kartu di dinding adalah screenshot potret 3:4 yang melengkung mengikuti lorong (`S.ratio = 3/4` di `spiralCorridorScene.ts`).

Yang bergerak sekarang adalah jendela Live Web utuh: toolbar, iframe, panel info. `liveDetachTransform` di `SpiralHero.tsx` memulai jendela itu sebagai kotak 16:9 kecil di tengah kartu, lalu `scale` seragam ke tengah layar. Bentuk langsung loncat dari kartu potret ke jendela landscape, dan chrome UI ikut mengecil seperti mainan.

Tumpukan terasa lebih wajar karena yang terbang adalah lembaran gambarnya dulu. Live Web baru muncul setelah lembaran sudah di depan kamera.

## Urutan yang natural

1. Yang lepas dari dinding adalah gambar yang diklik, masih 3:4, masih mengikuti lengkung di awal.
2. Gambar itu merata, menghadap kamera, membesar seragam. Rasio tidak diubah di tengah jalan.
3. Setelah gambar diam di depan, Live Web muncul di atasnya. Toolbar dan panel info muncul belakangan, tidak ikut terbang dari dinding.
4. Tutup: Live Web hilang, gambar yang sama pulang dan menempel lagi ke lengkung dinding.

Loncatan 3:4 ke 16:9 tetap ada. Cara natural: pudar di akhir, setelah gambar sudah di depan. Jangan regangkan gambar atau jendela.

## Opsi

1. Terbangkan gambar dinding 3:4, baru tampilkan Live Web. Paling natural untuk lorong.
2. Ubah kartu dinding jadi 16:9 supaya satu bentuk dari awal sampai Live Web. Lorong berubah total.
3. Biarkan jendela Live Web yang terbang seperti sekarang. Tetap kaku.

## Rekomendasi

Opsi 1. Yang tidak diselesaikan: demo desktop tetap 16:9, jadi di akhir tetap ada pergantian bentuk, hanya tidak di awal gerak.
