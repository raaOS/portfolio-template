# HANDOFF — lanjut kerja tanpa diagnosis ulang

Sesi baru membaca file ini **hanya jika** status di bawah `jalan` atau `tertunda`.
Kalau `diam`, lewati file ini setelah melihat statusnya.

Isi ulang file ini di akhir setiap tugas, dan **segera** jika token hampir habis.

## Status

`diam`

## Tugas

Tidak ada. Hero spiral 1.6.28 sudah dikerjakan; belum deploy.

## Sudah selesai

- Kartu demo dinding SpiralHero 16:9.
- Setiap instance dinding kiri dan kanan bisa diklik.
- Klik: kartu terkelupas ke tengah viewport (kiri dan kanan), baru live preview. Tutup: kartu kembali ke dinding.

## Langkah berikutnya

Tidak ada, kecuali owner minta deploy 1.6.28 atau ubahan hero lain.

## File tersentuh sesi terakhir

- `src/components/landing/spiralCorridorScene.ts`
- `src/components/landing/SpiralHero.tsx`
- `src/components/landing/landing.css`
- `CHANGELOG.md`
- `src/lib/constants.ts`
- `docs/tracker/INDEX_TRACKER.md`
- `docs/tracker/HANDOFF.md`
- `docs/tracker/logs/bugfix_hero_spiral_dinding_16x9_klik_kanan_2026_12_25.md`

## Jangan diulang

- Jangan kembalikan rasio kartu dinding ke 3:4.
- Jangan kembalikan satu tombol per template (itu yang membuat dinding kanan bisu).
- Jangan deploy kecuali owner minta.

## Terverifikasi / belum

- Terverifikasi: `tsc` 0 error, `npm run lint` PASS, `npm test` 1928 tes PASS (1 suite `site.test.ts` gagal karena `node:sqlite`, di luar area ini), browser 1440×900 dan 900×700.
- Belum: deploy produksi.
