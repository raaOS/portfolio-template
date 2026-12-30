# Fitur: video dinding spiral dan klik Live Web

- **Tanggal:** 2026-12-28
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Dinding Spiral Museum Ramp memutar rekaman Video Hero. Sekalian perbaiki bug: saat Live Web OS Desktop terbuka, klik ikon proyek di dalam demo malah membuka demo template lain.

## Perubahan

- Satu elemen video per template, dipakai bersama oleh semua kartu template itu di kedua dinding.
- Desktop: poster dulu, video menyusul. Jeda saat tab tersembunyi atau Live Web terbuka.
- HP, layar pendek, hemat data, reduced-motion: tetap poster. Slot tanpa video tetap gambar.
- Kartu dinding dipaksa tersembunyi dan tidak menerima klik saat Live Web terbuka. Jendela Live Web dinaikkan di atas z-index kartu.

## Verifikasi

- `npx tsc --noEmit` lulus.
- ESLint file yang disentuh lulus.
- Vitest `spiral-hero.test.tsx`: 10 tes lulus.
- Desktop 1920×1080: 3 video dinding berputar (OS Desktop, Infinite Canvas, Spatial Gallery). LeafThrough dan Depth Scroll tetap poster.
- Live Web OS Desktop: klik ikon “Komposisi Kinetik Mengalir” dan “Narasi Visual & Moodboard” membuka jendela proyek di dalam demo OS Desktop. Dialog tetap “Demo live OS Desktop”.
- Saat Live Web terbuka, video dinding jeda. Setelah ditutup, video lanjut.
- HP 390×844: 0 elemen video, dinding tetap poster.

## Batasan

- HP fisik belum diukur. Cek HP memakai emulasi lebar 390 di GPU komputer.
- Pratinjau CRUD Video Hero belum dicek visual karena login workspace.
- Recheck Spatial Gallery hitam di `onLoad` tidak diubah.
- Belum commit/deploy.
