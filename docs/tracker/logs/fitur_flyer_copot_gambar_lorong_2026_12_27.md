# Fitur: salinan gambar copot dari dinding lorong lalu pulang

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.
- **Izin owner:** ya, opsi salinan screenshot tanpa clip trapesium.

## Masalah

Animasi yang menggerakkan jendela Live Web terlihat jelek: skala X/Y membuat demo gepeng; skala seragam tidak terbaca sebagai copot dari dinding.

## Perbaikan

- `SpiralHero.tsx`: saat klik, salinan screenshot (`srcOf`) muncul di kotak kartu, terbang ke depan dengan skala seragam, lalu menyilang-pudar ke Live Web. Saat tutup, salinan muncul lagi dan pulang ke kotak dinding. Jendela Live Web tidak diubah ukurannya.
- Gambar di dinding tetap tampil di kanvas.
- `prefers-reduced-motion` atau tanpa `originRect`: buka/tutup instan, tanpa flyer.
- `landing.css`: transisi flyer `transform`/`opacity` 520 ms.

## Verifikasi

- `npx tsc --noEmit -p tsconfig.json`: 0 error.
- `npx eslint src/components/landing/SpiralHero.tsx src/components/landing/__tests__/spiral-hero.test.tsx`: 0 error, 0 warning.
- `npx vitest run src/components/landing/__tests__/spiral-hero.test.tsx src/components/landing/__tests__/landing-a11y.test.tsx`: 2 file, 15 tes PASS.
- Browser lokal `http://localhost:3000`:
  - Desktop 1920×1080: flyer mulai tepat di kartu OS Desktop 429×814; di 220 ms sudah bergeser ke tengah; Live Web `transform: none`. Tutup: flyer kembali mendekati kotak dinding, lalu hilang.
  - Kartu kecil Infinite Canvas 55×158: flyer membesar seragam ~1.08 → ~2.50.
  - HP 390×844: Live Web penuh 390×844 tanpa regang; kartu kecil membesar seragam; setelah tutup koridor kembali.

## Batasan

- Flyer persegi mengikuti kotak AABB kartu, belum dipotong mengikuti trapesium perspektif dinding.
- Kartu depan yang sudah hampir setinggi layar hanya bergeser sedikit ke tengah, karena tidak ada ruang untuk membesar.
