# Fitur: gambar dinding copot miring, Live Web menyusul

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Gambar yang menempel di dinding terlepas dengan sudut awal. Jika miring, tetap miring saat copot, maju, lalu membesar. Live Web sudah ada saat membesar. Pergantian gambar ke Live Web tanpa jeda.

## Perubahan

- `spiralCorridorScene.ts`: mesh yang diklik lepas dari dinding, maju, merata, membesar. Loop tetap jalan selama angkat/pulang. Salinan lain template itu disembunyikan; mesh yang terbang tetap tampil.
- `SpiralHero.tsx`: iframe mulai dimuat saat klik. Screenshot menimpa demo sampai live siap, lalu pudar. Toolbar muncul setelah kartu di depan. Tutup: gambar mengecil, mundur, miring, menempel.
- `landing.css`: hapus FLIP 560ms pada jendela Live Web.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 2 file / 15 tes PASS (`spiral-hero`, `landing-a11y`).
- Browser desktop: Spatial Gallery copot dari dinding, slot dinding kosong, kartu masih miring saat maju. Setelah terbuka, Live Web penuh tanpa gambar dinding di belakang. Tutup: kanvas kembali, 5 kartu kembali.
- Browser HP 390×844: LeafThrough terbuka fullscreen; tutup, lorong kembali.

## Batasan

- Live Web tetap jendela datar di depan, tidak menempel di lengkung dinding.
- Jika demo lambat, gambar tetap tampil sampai iframe siap, baru pudar.
- `prefers-reduced-motion` / fallback grid: buka-tutup langsung.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
