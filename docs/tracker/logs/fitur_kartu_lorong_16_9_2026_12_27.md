# Fitur: kartu lorong 16:9

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Ubah kartu dinding jadi 16:9 supaya satu bentuk dari dinding sampai Live Web.

## Perubahan

- `spiralCorridorScene.ts`: rasio kartu `16/9`. Screenshot di-crop ke 16:9. Jika lebar kartu melewati panggung, tinggi dan lebar dikecilkan bersama agar rasio tetap 16:9.
- `SpiralHero.tsx`: animasi buka mulai dari kotak kartu, skala seragam.

## Verifikasi

- `npx tsc --noEmit` lulus.
- eslint file tersentuh lulus.
- Vitest: 2 file / 15 tes PASS.
- Browser desktop: kartu dinding landscape; buka `scale 0.26` → `1`, iframe sudah ada; tutup, 5 kartu kembali.
- Browser HP 390×844: kartu landscape di dinding; Live Web fullscreen 390×844; tutup, 5 kartu kembali.

## Batasan

- Jendela Live Web desktop masih lebih lebar dari 16:9 jika panel info terbuka.
- Slider “Tinggi gambar” tetap ada; lebar mengikuti 16:9 dan batas panggung.
