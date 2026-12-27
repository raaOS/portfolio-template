# Analisis: Live Web tidak nyatu dengan gambar dinding

- **Tanggal:** 2026-12-27
- **Status:** Jawaban analisis. Kode tidak diubah. Menunggu keputusan owner.

## Yang terlihat di foto owner

Jendela Live Web OS Desktop sudah terbuka di tengah, datar. Di belakangnya, gambar dinding OS Desktop yang sama masih tampil, lebih besar, dan melengkung mengikuti lorong. Dua salinan template yang sama, pose berbeda. Itu sebabnya tidak nyatu.

## Akar

`landing.css` sengaja membiarkan kanvas lorong tetap terlihat saat `mag-live-active`. Gambar dinding tidak disembunyikan. Live Web adalah lapisan HTML terpisah di atas kanvas.

## Ganti semua gambar dinding jadi Live Web?

Jangan untuk 5 kartu sekaligus. Lima iframe demo berat di HP/WebView. Iframe biasa juga kotak datar: tidak bisa mengikuti dinding lengkung tanpa proyeksi CSS 3D.

Yang bisa: satu iframe saja, untuk kartu yang diklik.

## Opsi

1. Saat Live Web terbuka, sembunyikan gambar dinding kartu itu (atau seluruh kanvas). Tidak ada dobel gambar. Jendela live tetap datar di tengah, tidak menempel di pose dinding.
2. Satu Live Web ditempel ke bidang kartu yang diklik lewat CSS 3D, lalu bidang itu maju ke kamera. Ini yang benar-benar nyatu. Lebih sulit, iframe di HP bisa patah-patah saat bergerak.
3. Lima kartu dinding jadi Live Web. Paling berat, dan tetap butuh CSS 3D agar ikut lengkung.

## Rekomendasi

Jangan ganti semua gambar dinding. Minimal: sembunyikan gambar dinding yang sedang dibuka supaya tidak dobel. Kalau owner ingin nyatu dari dinding, pakai opsi 2 untuk satu kartu saja.
