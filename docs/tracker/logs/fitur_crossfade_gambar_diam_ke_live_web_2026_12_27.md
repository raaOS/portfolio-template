# Fitur: crossfade gambar diam ke Live Web

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Pakai crossfade pendek di akhir, supaya pergantian gambar dinding yang sudah membesar ke Live Web tidak kedip.

## Perubahan

- `SpiralHero.tsx`: setelah gambar diam dan pratinjau siap, Live Web opacity 0 → 1. Kanvas baru disembunyikan setelah 280 ms. `prefers-reduced-motion` langsung tampil tanpa fade.
- `landing.css`: frame dan backdrop Live Web memakai transisi opacity 280 ms.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file TS tersentuh lulus.
- Vitest: 3 file / 20 tes PASS (`spiral-hero`, `landing-a11y`, `spiralLiveDemoSize`).
- Browser desktop 1920×1080, Infinite Canvas: fade mulai ~1738 ms, opacity naik 0.04 → 0.96, kanvas tetap tampil selama fade. Settled ~1997 ms, kanvas tersembunyi, Live Web opacity 1. Info tertutup. Tutup: lorong kembali.
- Browser HP 390×844: fade 25 sampel, kanvas tampil selama fade, settled ~2193 ms. Info tertutup. Tutup: lorong kembali.

## Batasan

- Jeda muat pratinjau setelah gambar diam tetap ada. Crossfade hanya menghaluskan pergantian setelah demo siap.
- Jika screenshot dinding dan Live Web tidak sama, selama fade bisa terlihat dobel samar.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
