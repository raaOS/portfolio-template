# Fitur: sembunyikan gambar dinding saat Live Web terbuka

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Opsi A: jangan ganti dinding jadi 5 Live Web. Saat demo terbuka penuh, gambar dinding template itu disembunyikan. Hanya jendela Live Web yang tampil.

## Perubahan

- `spiralCorridorScene.ts`: `setHiddenImage` menyembunyikan semua salinan mesh template yang dibuka.
- `SpiralHero.tsx`: gambar disembunyikan saat buka; dikembalikan saat tutup. Class `spiral-live-settled` dipasang setelah jendela terbuka penuh.
- `landing.css`: selama lepas/pulang, kanvas lorong tetap tampil. Setelah terbuka penuh, kanvas disembunyikan supaya tidak dobel di belakang Live Web.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 2 file / 15 tes PASS (`spiral-hero`, `landing-a11y`).
- Browser desktop: buka OS Desktop, kanvas `visible` saat skala ~0.26, lalu `hidden` setelah terbuka; tidak ada gambar dinding di belakang demo. Tutup, kanvas dan 5 kartu kembali. Spatial Gallery sama.
- Browser HP 390×844: LeafThrough fullscreen 390×844, kanvas `hidden`; tutup, lorong kembali.

## Batasan

- Jendela Live Web tetap datar di tengah, tidak menempel di pose dinding lengkung.
- Tidak ada 5 iframe di dinding.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
