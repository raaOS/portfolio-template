# Bugfix: klik kartu lorong spiral dan efek buka-tutup Live Web

- **Tanggal:** 2026-12-27
- **Status:** Terverifikasi lokal (tsc, eslint, vitest, Playwright desktop + mobile). Belum commit/deploy.

## Masalah & Akar

1. **Banyak gambar di dinding lorong tidak merespons klik**
   - `SpiralHero` hanya merender 5 `<button>` (satu per template), sedangkan `spiralCorridorScene.ts` menampilkan ~34 gambar berulang di dinding kiri dan kanan (`pool[0]` & `pool[1]`). Hanya 1 salinan per template yang mendapat tombol.
   - `updateButtons()` membuang seluruh kartu depan yang sebagian melewati `camera.near` (`tmpVec.z >= -camera.near`), dan tidak mengurutkan `zIndex` tombol sehingga kartu belakang bisa menutupi kartu depan.
   - `onTouchMove` memanggil `event.preventDefault()` langsung tanpa ambang gerak, berisiko menelan tap di layar sentuh.
2. **Visual saat klik & tutup Live Web**
   - `body.mag-live-active .mag-stage canvas { visibility: hidden; }` ikut menyembunyikan kanvas `SpiralHero`, membuat lorong dan gambar di dinding hilang saat demo dibuka.
   - Live Web muncul/hilang instan tanpa membesar dari posisi kartu di dinding dan mengecil kembali ke dinding saat ditutup.

## Perbaikan

- `src/components/landing/spiralCorridorScene.ts`:
  - Tambah raycasting 3D (`THREE.Raycaster`) pada `pointerup` dan `pointermove` untuk semua mesh `PictureItem` yang tampil di kedua dinding, lengkap dengan proyeksi rect kartu & `cursor: pointer`.
  - Invalidate `boundingSphere`/`boundingBox` saat posisi mesh diperbarui (`placePicture`) agar raycast akurat saat lorong digulir.
  - Tambah `clipPolygonToNearPlane()` agar kartu besar di tepi depan koridor tetap punya area klik valid dan rect asal animasi.
  - Tambah `zIndex` tombol berdasarkan kedalaman `u`, `preserveDrawingBuffer: true`, render ulang saat resize dalam keadaan pause, dan ambang 8px pada `onTouchMove`.
- `src/components/landing/SpiralHero.tsx` & `src/components/landing/landing.css`:
  - Pertahankan kanvas `.spiral-hero-stage canvas` tetap terlihat redup di balik scrim saat `mag-live-active` (gambar tetap menempel di dinding, tidak terlepas/hilang).
  - Tambah transisi FLIP `transform` + `opacity` pada `.spiral-live-frame` agar Live Web langsung membesar dari posisi kartu dinding yang diklik dan mengecil kembali ke posisi kartu saat ditutup (`prefers-reduced-motion` dan transisi 0ms tetap instan).
  - Tambah fallback timeout `demoReady` (12 detik).
- `src/components/landing/__tests__/spiral-hero.test.tsx`:
  - Tambah tes regresi `clipPolygonToNearPlane` dan aturan CSS `landing.css`.

## Verifikasi

- `npx tsc --noEmit -p tsconfig.json`: 0 error.
- `npx eslint src/components/landing/SpiralHero.tsx src/components/landing/spiralCorridorScene.ts src/components/landing/__tests__/spiral-hero.test.tsx`: 0 error, 0 warning.
- `npx vitest run src/components/landing/__tests__/spiral-hero.test.tsx src/components/landing/__tests__/landing-a11y.test.tsx src/components/landing/__tests__/magazine-showcase.test.tsx src/app/workspace/desktop/panels/__tests__/HeroVideosPanel.test.tsx`: 4 file, 43 tes PASS.
- Playwright `http://localhost:3000`: 10/10 titik gambar dinding (kiri depan terpotong near-plane, kanan berulang, hingga lorong dalam) membuka demo live yang tepat (`canvasVisibility: "visible"`, `afterCloseCount: 0`, `PAGE_ERRORS: []`); tap mobile `390x844` membuka dan menutup demo bersih.
