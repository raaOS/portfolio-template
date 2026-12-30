# Analisis: kenapa efek Live Web lorong tidak seperti tumpukan gambar

- **Tanggal:** 2026-12-27
- **Status:** Jawaban analisis. Kode tidak diubah. Menunggu keputusan owner jika ingin menyamakan dengan tumpukan.

## Pertanyaan owner

Kenapa lorong spiral tidak bisa memakai efek Live Web seperti tumpukan gambar.

## Beda perilaku

Tumpukan (`MagazineShowcase` + `MagazineScene`):
- Ketuk lembaran → lembaran 3D itu sendiri terangkat menghadap kamera (`uFocusProgress`, `focusScale`, `focusZ`, durasi `viewDuration`).
- Setelah terangkat tuntas, kanvas disembunyikan dan jendela Live Web muncul di tengah.
- Tutup → lembaran turun kembali ke tumpukan.

Lorong spiral sekarang:
- Gambar tetap menempel di dinding.
- Yang bergerak hanya salinan screenshot 2D yang terbang ke tengah, lalu berganti ke Live Web.
- Itu sebabnya terasa beda: di tumpukan yang datang ke kamera adalah karyanya sendiri; di lorong yang datang adalah stiker 2D, lalu jendela lain muncul.

Jendela Live Web tumpukan juga di tengah layar. Yang khas dari tumpukan adalah angkatan 3D sebelum jendela itu.

## Bisa disamakan?

Bisa, dengan menganimasikan mesh gambar yang diklik di `spiralCorridorScene.ts`: lepas dari dinding, hadapkan ke kamera, maju, lalu tampilkan Live Web yang sama. Tutup: Live Web hilang, mesh pulang ke dinding.

Itu mengubah keputusan sebelumnya bahwa gambar tetap di dinding. Salinan lain template yang sama di dinding seberang tetap di tempat.

## Opsi

1. Samakan dengan tumpukan: angkat mesh 3D yang diklik, baru buka Live Web. Paling mirip. Lebih banyak kerja di scene lorong.
2. Biarkan flyer 2D sekarang. Lebih murah, tetap terasa beda dari tumpukan.
3. Flyer 2D dulu, Live Web menempel di pose depan flyer. Masih 2D, tidak sekuat angkatan 3D tumpukan.

Rekomendasi: opsi 1 jika owner ingin rasa yang sama dengan tumpukan.
