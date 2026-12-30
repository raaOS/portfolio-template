# Analisis: video di dinding Spiral Museum Ramp

- **Tanggal:** 2026-12-28
- **Status:** Analisis saja. Kode tidak diubah.

## Pertanyaan owner

Aset dinding sebenarnya video. Bisa jadi video? Cek dulu apakah masih kencang di semua device. Kalau lambat, apa solusinya?

## Yang ada sekarang

- Dinding spiral memakai poster/screenshot. `SpiralHero` hanya mengirim `src` ke scene.
- Video Hero sudah ada untuk 3 slot: OS Desktop 1,83 MB, Infinite Canvas 0,38 MB, Spatial Gallery 2,92 MB. LeafThrough dan Depth Scroll belum punya video (404).
- Tumpukan Demo sudah memutar video, tetapi hanya 1 rekaman, dan HP / layar pendek / hemat data tetap poster.

## Ukuran sekarang, sebelum video

- Desktop 1920×1080: 236 frame dalam 2 detik, rata-rata 8,5 ms, p95 8,5 ms, terburuk 16,7 ms.
- Jendela 390×844: lorong WebGL tetap jalan, 238 frame, rata-rata 8,4 ms. Ini GPU komputer yang meniru lebar HP, bukan HP sungguhan.

## Risiko kalau semua kartu memutar video

- Tiga video sekaligus sekitar 5,1 MB unduhan, plus decode dan unggah tekstur tiap frame.
- Di HP sungguhan itu bisa tersendat. Belum diukur di HP fisik.
- Memutar satu video per kartu akan jauh lebih berat, karena satu template muncul berkali-kali di kedua dinding.

## Solusi yang disarankan

- Satu elemen video per template, dipakai bersama oleh semua kartu template itu.
- Desktop: poster dulu, video menyusul. Jeda saat tab tersembunyi atau Live Web terbuka.
- HP, layar pendek, hemat data, reduced-motion: tetap poster.
- Slot tanpa video tetap gambar.

## Belum dikerjakan

- Video belum dipasang di dinding. Menunggu keputusan owner.
