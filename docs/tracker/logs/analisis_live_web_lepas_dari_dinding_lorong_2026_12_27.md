# Analisis: Live Web lepas dari dinding lorong

- **Tanggal:** 2026-12-27
- **Status:** Jawaban analisis. Kode tidak diubah. Menunggu keputusan owner.

## Pertanyaan owner

Apakah gambar/video di lorong sebaiknya diganti Live Web langsung. Owner menilai jelek: gambar dinding dipaksa membesar/ketarik, lalu demo Live Web hanya muncul setelahnya. Yang diinginkan: Live Web benar-benar lepas dari dinding dan membesar.

## Diagnosis

Kartu di dinding memakai rasio `3/4` (`S.ratio` di `spiralCorridorScene.ts`). Setelah permintaan 16:9, `applyLift` melebarkan mesh dari lebar dinding ke `height * 16/9`. Itu meregangkan screenshot. Live Web baru fade-in setelah angkat tuntas (`liveMotion === 'open'` di `SpiralHero.tsx`). Jadi yang membesar adalah gambar diam, lalu jendela lain muncul.

Tumpukan juga mengangkat lembaran screenshot dulu, baru menaruh Live Web di atasnya. Bedanya lembaran tumpukan sudah mendekati rasio demo, jadi tidak ketarik seperti kartu 3:4 lorong.

Mengganti semua kartu dinding dengan iframe Live Web berarti 5 demo hidup sekaligus. Itu bertentangan dengan aturan lorong: satu klik = satu iframe. Berat di HP/WebView, dan kartu dinding tetap 3:4 sementara demo desktop 16:9.

Live Web tidak bisa menempel di mesh dinding melengkung tanpa lapisan HTML terpisah. Yang bisa: satu iframe muncul di posisi kartu yang diklik, lalu jendela itu sendiri bergerak ke tengah dan membesar seragam.

## Risiko jika Live Web yang bergerak

- Kartu dinding 3:4 vs demo 16:9: jendela harus mulai sebagai 16:9 kecil di dekat kartu, atau rasio berubah di tengah jalan (itu yang terasa ketarik).
- Iframe yang di-scale saat animasi bisa patah-patah di HP.
- `prefers-reduced-motion`: buka/tutup langsung tanpa terbang.

## Opsi

1. Dinding tetap screenshot. Saat klik, satu jendela Live Web muncul di kartu itu, lalu lepas dan membesar seragam ke tengah. Tutup: jendela mengecil pulang ke kartu. Mesh 3D tidak diregangkan.
2. Ganti semua gambar dinding dengan Live Web. Terasa “hidup”, tapi 5 iframe, boros, dan rasio dinding tetap tidak cocok.
3. Biarkan angkat mesh 3D + Live Web muncul belakangan. Paling dekat dengan tumpukan, tapi inilah yang owner nilai jelek.

## Rekomendasi

Opsi 1. Yang lepas dari dinding harus jendela Live Web-nya, dengan skala seragam. Gambar dinding tidak dipaksa jadi 16:9.

Yang tidak diselesaikan opsi 1: kartu di dinding tetap screenshot 3:4 sampai diklik.
