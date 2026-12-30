# Fitur: copot hanya gambar dinding, Live Web setelah diam

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Opsi 1. Saat copot hanya gambar dinding yang terbang. Tidak ada tumpukan screenshot HTML + iframe. Live Web muncul sekali setelah gambar diam di depan. Live Web tidak dilengkungkan.

## Perubahan

- `SpiralHero.tsx`: selama angkat/pulang, overlay Live Web disembunyikan. Iframe boleh dimuat di belakang. Tidak ada `setState` tiap frame. Tidak ada lapisan `.spiral-live-shot`.
- `spiralCorridorScene.ts`: hapus callback frame angkat. Setelah kartu diam, loop tidak menggambar terus. Tombol kartu tidak dihitung ulang saat Live Web terbuka.
- `landing.css`: hapus gaya shot terbang.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 2 file / 15 tes PASS (`spiral-hero`, `landing-a11y`).
- Browser desktop: saat copot Spatial Gallery, kanvas tampil, Live Web `hidden`, tidak ada shot HTML. Setelah ~872ms Live Web tampil, kanvas `hidden`. Tutup: Live Web langsung hilang, kanvas kembali, 5 kartu kembali.
- Browser HP 390×844: LeafThrough terbuka fullscreen setelah demo siap; tutup, lorong kembali.

## Batasan

- Ada satu pergantian di akhir: gambar diam, lalu jendela Live Web datar.
- Jika demo lambat, gambar tetap di depan sampai iframe siap.
- Live Web tidak mengikuti lengkung dinding.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
