# Bugfix: lorong dan dinding tetap tampil saat Live Web terbuka

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Laporan owner

Saat Live Web terbuka, bagian belakang lorong dan dinding hilang. Screenshot owner menampilkan jendela OS Desktop di atas latar abu-abu, tanpa lorong.

## Akar

Setelah Live Web penuh, CSS `body.spiral-live-settled` menyembunyikan seluruh kanvas spiral. Latar halaman yang tersisa hanya abu-abu dengan strip biru.

## Perubahan

- `landing.css`: kanvas spiral tetap tampil saat Live Web terbuka. Aturan sembunyi kanvas setelah settle dihapus.
- `SpiralHero.tsx` + `spiralCorridorScene.ts`: setelah Live Web penuh, mesh gambar yang sudah mendarat disembunyikan supaya tidak dobel di belakang demo. Salinan template yang sama di dinding tetap disembunyikan. Tutup: mesh dikembalikan untuk animasi pulang.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file TS tersentuh lulus.
- Vitest: 3 file / 20 tes PASS (`spiral-hero`, `landing-a11y`, `spiralLiveDemoSize`).
- Browser desktop 1920×1080, OS Desktop: setelah settle, kanvas `visibility: visible`. Jendela Live Web 1783×1044 di 69,18. Tepi kanan menampilkan dinding lorong dan kartu lain. Info tertutup. Tutup: lorong dan kartu OS Desktop kembali.
- Browser HP 390×844: Live Web fullscreen, Info tertutup. Tutup: lorong kembali.

## Batasan

- Di HP, Live Web menutup hampir seluruh layar, jadi lorong di belakang hampir tidak terlihat selama demo terbuka.
- Backdrop Live Web tetap menggelapkan lorong di sekitar jendela.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
