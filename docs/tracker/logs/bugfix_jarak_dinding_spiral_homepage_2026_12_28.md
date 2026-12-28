# Bugfix: dinding Spiral Museum Ramp di halaman utama terlalu jauh

- **Tanggal:** 2026-12-28
- **Status:** Diperbaiki lokal. Belum commit/deploy.

## Masalah

Pratinjau Video Hero menampilkan dinding kiri dekat dengan dinding kanan. Halaman utama menampilkan lorong yang jauh lebih lebar. Owner menyukai tampilan pratinjau.

Penyebab: jarak kamera tetap 720 px, sementara lebar panggung pratinjau sekitar 690 px dan halaman utama selebar jendela. Sudut pandang halaman utama jadi jauh lebih lebar.

## Perubahan

- Jarak kamera ikut lebar panggung, diukur dari lebar pratinjau 690 px.
- Di lebar itu jarak tetap 720 px. Panggung lebih lebar memakai jarak lebih jauh, jadi sudut pandangnya sama.

## Verifikasi

- `npx tsc --noEmit` lulus. ESLint file yang disentuh lulus.
- Vitest SpiralHero: 10 tes lulus, termasuk jarak kamera 720 di lebar 690 dan 1440 di lebar dua kali.
- Homepage 1920×1080: dinding kiri dekat dengan dinding kanan, mirip pratinjau. Klik LeafThrough membuka Live Web. Belum commit/deploy.
- Pratinjau CRUD tidak dibuka ulang: `/workspace/hero-videos` mengarah ke login.
