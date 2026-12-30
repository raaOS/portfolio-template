# Analisis: animasi Live Web diregangkan ditolak; usulan copot salinan gambar

- **Tanggal:** 2026-12-27
- **Status:** Animasi regang X/Y dihentikan dan dikembalikan. Usulan baru menunggu izin owner. Kode usulan belum ditulis.

## Yang ditolak owner

Perbaikan sebelumnya memperlambat Live Web dan memakai skala X/Y agar frame mengikuti kotak gambar dinding. Owner menilai animasinya jelek, lalu minta dihentikan.

Akar jeleknya: yang digerakkan adalah jendela Live Web (chrome + iframe). Gambar di dinding tinggi/miring; jendela live lebar. Skala X/Y membuat demo gepeng. Skala seragam membuat kotak landscape kecil yang tidak terbaca sebagai copot dari dinding.

## Usulan

Jangan gerakkan jendela Live Web. Yang copot dan pulang adalah **salinan screenshot** kartu yang diklik.

1. Gambar di dinding tetap menempel.
2. Klik: salinan screenshot muncul tepat di kotak kartu, lalu terbang ke depan dengan skala seragam.
3. Di depan, salinan menyilang-pudar menjadi Live Web ukuran penuh.
4. Close: Live Web pudar, salinan muncul lagi, terbang pulang ke kotak dinding, lalu hilang.

`prefers-reduced-motion`: buka/tutup instan, tanpa terbang.

Risiko: kartu di dinding berbentuk trapesium perspektif; salinan persegi perlu `clip-path` dari proyeksi mesh agar pas. Itu bisa ditambah jika owner setuju arah ini.

## Tidak dikerjakan

Kode usulan belum ditulis. Menunggu keputusan owner.
