# Bugfix: gambar copot duduk di tengah layar

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Masalah

Setelah gambar dinding membesar di depan, posisinya terlalu ke bawah. Kamera lorong memakai `originY` 63, jadi sumbu kamera bukan pusat layar.

## Perubahan

- `spiralCorridorScene.ts`: kartu yang sudah di depan ditaruh di sinar tengah viewport, bukan di sumbu kamera.
- Di layar sempit, lorong menikung bisa menaruh kartu itu di balik dinding. Kartu dimajukan di sinar yang sama dan bidang 3D dikecilkan supaya tetap di depan, ukuran di layar tetap, pusat tetap di tengah.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 2 file / 15 tes PASS (`spiral-hero`, `landing-a11y`).
- Browser desktop 1920×1080: gambar OS Desktop yang diam di depan terukur di tengah kanvas. Live Web OS Desktop: tengah bingkai 960×541, tengah layar 960×540. Tutup: 5 kartu lorong kembali.
- Browser HP 390×844: sudut kartu LeafThrough yang diam terproyeksi di tengah viewport. Live Web fullscreen. Tutup: LeafThrough kembali di dinding.

## Batasan

- Di HP, kartu 16:9 yang sudah di tengah hanya pita pendek di tengah layar tinggi.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
