# Bugfix: animasi copot lorong tidak lagi berat

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Laporan owner

Tampilan copot sudah disukai. Masalahnya: saat gambar dinding copot dan membesar, animasi terasa sangat berat, tidak smooth, dan tidak natural.

## Akar

- Iframe pratinjau Live Web mulai boot di main thread saat mesh masih terbang. Profil sebelumnya: long task ~82ms di tengah angkat.
- Tiap frame angkat, lorong tetap menghitung ulang dinding (`ROOM_ALONG_SEG` 256) dan semua kartu, padahal koridor sedang diam.
- Interpolasi mesh memakai posisi frame sebelumnya, jadi gerak bisa tertarik ke pose yang sudah bergeser.

## Perubahan

- `spiralCorridorScene.ts`: simpan pose dinding di `liftFrom`, lerp dari situ ke pose depan. Saat copot/pulang, `updateRoom` dan `placePictures` dilewati.
- `SpiralHero.tsx`: iframe `src` baru dipasang setelah angkat selesai. `onLoad` diabaikan sebelum pratinjau diizinkan.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 3 file / 18 tes PASS (`spiral-hero`, `landing-a11y`, `spiralLiveDemoSize`).
- Browser desktop 1920×1080, Spatial Gallery: selama ~860ms copot, iframe `src` kosong. Frame ~8–9ms, tidak ada frame lambat di jendela itu. Live Web kemudian terbuka, Info tertutup. Tutup: lorong kembali.
- Browser desktop, OS Desktop: copot max frame 9ms. Long task 84ms dan 61ms muncul setelah iframe mulai dimuat (~1248ms dan ~1532ms), bukan saat gambar terbang. Tutup: avg 8ms, max 9ms.
- Browser HP 390×844, OS Desktop: copot avg 8ms, max 9ms, tidak ada frame lambat. Iframe `src` kosong sampai ~920ms. Live Web terbuka tanpa Info. Tutup: lorong kembali.

## Batasan

- Setelah gambar diam, boot pratinjau masih bisa menahan main thread sebentar. Itu terjadi setelah animasi copot, bukan di tengah gerak.
- Live Web muncul sedikit lebih lambat daripada sebelumnya, karena pratinjau baru mulai setelah gambar diam. Gambar tetap di depan sampai iframe siap.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
