# Fitur: Live Web lorong lepas dari dinding

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Dinding tetap screenshot. Yang lepas dari kartu adalah satu jendela Live Web yang membesar seragam. Gambar dinding tidak diregangkan. Tidak ada 5 iframe sekaligus.

## Perubahan

- `SpiralHero.tsx`: klik membuka jendela Live Web di posisi kartu, lalu `translate + scale` seragam 560ms ke tengah. Tutup mengecil pulang ke kartu. Mesh 3D tidak diangkat.
- `landing.css`: transisi `transform` 560ms pada `.spiral-live-frame`. Kanvas lorong tetap terlihat.
- Bingkai demo desktop lorong tetap 16:9.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 2 file / 15 tes PASS (`spiral-hero`, `landing-a11y`).
- Browser desktop: buka `matrix(0.1529, 0, 0, 0.1529, …)` → `matrix(1,0,0,1,0,0)`; iframe `/preview/os-desktop` sudah ada selama animasi; tutup mengecil seragam lalu lorong kembali.
- Browser HP 390×844: skala seragam `0.0503` → fullscreen 390×844; tutup, 5 kartu dinding kembali.

## Batasan

- Kartu di dinding tetap screenshot 3:4 sampai diklik.
- Jendela mulai sebagai 16:9 kecil di tengah kartu, jadi tidak menutupi seluruh kartu potret.
- `prefers-reduced-motion` / fallback grid: buka-tutup langsung.
