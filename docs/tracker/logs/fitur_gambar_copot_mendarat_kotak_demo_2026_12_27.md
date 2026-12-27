# Fitur: gambar copot mendarat di kotak demo Live Web

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Opsi 1. Gambar dinding mendarat di posisi area demo Live Web. Header muncul di atas kotak itu. Gambar 16:9 tidak diregangkan ke jendela penuh.

## Akar jeda

- Gambar yang membesar duduk di tengah layar, pusat y = 540 pada 1920×1080.
- Jendela Live Web juga di tengah, tetapi header 40 px membuat area demo mulai di y = 59, pusat y = 560.
- Saat Live Web muncul, konten 16:9 turun sekitar 20 px.

## Perubahan

- `spiralLiveDemoSize.ts`: `spiralLiveDemoBox` menghitung ukuran dan pusat area demo, termasuk geseran header.
- `SpiralHero.tsx`: klik mengirim pusat itu ke `beginLift`. Overlay memakai kotak jendela yang sama.
- `spiralCorridorScene.ts`: kartu diangkat ke sinar pusat area demo, bukan pusat layar.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 3 file / 20 tes PASS (`spiralLiveDemoSize`, `spiral-hero`, `landing-a11y`).
- Browser desktop 1920×1080, Infinite Canvas: gambar diam terukur tepi kiri ~71, atas 59, kanan ~1850, bawah ~1060. Area demo Live Web 1781×1002 di kiri 70, atas 59, pusat 960.5×560. Live Web terbuka dengan Info tertutup. Tutup: lorong kembali.
- Browser HP 390×844: Live Web Infinite Canvas terbuka penuh, Info tertutup. Tutup: lorong kembali.

## Batasan

- Di HP, Live Web tetap penuh layar. Gambar 16:9 tidak bisa sama tinggi tanpa diregangkan.
- Setelah gambar diam, masih ada jeda muat pratinjau. Itu jeda waktu, terpisah dari geseran posisi.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
