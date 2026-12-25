# Bugfix: Hero Spiral — kartu 16:9, klik dinding kanan, animasi kupas

- **Tanggal:** 2026-12-25
- **Status:** Selesai di kode, terverifikasi lokal. Belum deploy.
- **Versi:** 1.6.28

## Permintaan owner

1. Demo template di dinding homepage harus 16:9.
2. Demo di dinding kanan harus bisa diklik.
3. Klik tidak langsung membuka preview: animasi kartu terkelupas dari dinding ke tengah; saat tutup, kembali pelan ke dinding. Samakan konsep buka/tutup tumpukan gambar yang sudah ada.

## Akar masalah

- `spiralCorridorScene.ts` memakai `ratio: 3/4`, jadi screenshot 16:10 terpotong jadi potret.
- `updateButtons` hanya memasang satu `<button>` per template, menempel ke instance dengan area layar terbesar. Template yang tampil di kedua dinding hanya bisa diklik di satu sisi; dinding kanan sering kalah besar sehingga tidak merespons.

## Perbaikan

- Rasio dinding `16/9`, tinggi kartu 42% viewport agar landscape muat.
- Tombol hit per instance terlihat (pool 32), termasuk dinding kanan. Kartu jauh yang terlalu kecil dilewati. `min-width/min-height` tombol kartu di-reset agar tidak dipaksa 44px.
- Klik memulai `peelOpen` (kartu ke tengah), overlay live setelah animasi. Tutup: overlay hilang, `peelClose` mengembalikan kartu ke dinding. Konsep sama dengan angkat/kembali lembaran MagazineShowcase.

## File

- `src/components/landing/spiralCorridorScene.ts`
- `src/components/landing/SpiralHero.tsx`
- `src/components/landing/landing.css`
- `CHANGELOG.md`, `src/lib/constants.ts`

## Verifikasi

- `npx tsc --noEmit` 0 error
- `npx eslint` file tersentuh: 0 error
- `npx vitest run` spiral-hero + landing-a11y + constants: 3 file, 19 tes PASS
- Browser Playwright 1440×900 dan 900×700: dinding 16:9, klik kiri dan kanan, overlay tidak muncul di 400 ms (animasi kupas), live preview setelahnya, tutup mengembalikan kartu
- Tidak deploy
