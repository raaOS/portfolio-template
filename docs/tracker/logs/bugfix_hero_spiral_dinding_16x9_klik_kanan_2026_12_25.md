# Bugfix: Hero Spiral — kartu 16:9, klik dinding kanan, animasi kupas

- **Tanggal:** 2026-12-25
- **Status:** Selesai di kode, terverifikasi lokal. Belum deploy.
- **Versi:** 1.6.28

## Permintaan owner

1. Demo template di dinding homepage harus 16:9.
2. Demo di dinding kanan harus bisa diklik.
3. Klik tidak langsung membuka preview: animasi kartu terkelupas dari dinding ke tengah; saat tutup, kembali pelan ke dinding. Samakan konsep buka/tutup tumpukan gambar yang sudah ada.
4. Bukti PR sebelumnya ditolak: kupas dinding kanan mendarat besar di tepi kanan; tutup tidak kembali ke dinding; beberapa kartu kanan tampak abu-abu.

## Akar masalah

- `spiralCorridorScene.ts` memakai `ratio: 3/4`, jadi screenshot 16:10 terpotong jadi potret.
- `updateButtons` hanya memasang satu `<button>` per template, menempel ke instance dengan area layar terbesar. Template yang tampil di kedua dinding hanya bisa diklik di satu sisi; dinding kanan sering kalah besar sehingga tidak merespons.
- Pose pusat kupas memakai koordinat lokal kamera (`lx, ±0.5*h, -dist` × `camera.matrixWorld`). Kamera off-axis (`originX: 50`) plus yaw pointer saat klik kanan membuat pose itu mendarat di tepi kanan, bukan pusat viewport.
- `peelClose` menyetel `peel.t = 1` sementara loop menambah `t`, jadi animasi tutup selesai seketika dan kartu tertinggal besar di kanan.

## Perbaikan

- Rasio dinding `16/9`, tinggi kartu 42% viewport agar landscape muat.
- Tombol hit per instance terlihat (pool 32), termasuk dinding kanan. Kartu jauh yang terlalu kecil dilewati. `min-width/min-height` tombol kartu di-reset agar tidak dipaksa 44px.
- Klik memulai `peelOpen` (kartu ke tengah), overlay live setelah animasi. Tutup: overlay hilang, `peelClose` mengembalikan kartu ke dinding. Konsep sama dengan angkat/kembali lembaran MagazineShowcase.
- `fillCenterPose` unproject NDC `(0,0)` agar pusat layar tetap pusat meski kamera yaw. Selama kupas, pointer diabaikan dan `pointerTarget` kembali ke `(0,0)`; pose pusat dihitung ulang tiap frame setelah `aimCamera`. `peelClose` mulai `t = 0` dari pose sekarang ke pose dinding.

## Kartu abu-abu di dinding kanan

Bukan regresi tekstur. Kartu itu preview Infinite Canvas (`/landing/infinite-canvas.webp`): latar kanvas memang abu-abu muda. Saat kamera menoleh ke kanan, preview lengkap terlihat (potret + “Politik Pop Digital”). Kartu tetap 16:9 dan berisi konten.

## File

- `src/components/landing/spiralCorridorScene.ts`
- `src/components/landing/SpiralHero.tsx`
- `src/components/landing/landing.css`
- `CHANGELOG.md`, `src/lib/constants.ts`

## Verifikasi

- `npx tsc --noEmit` 0 error
- `npm run lint` PASS
- `npm test`: 1928 tes PASS; 1 suite gagal (`src/crud/shared/settings/__tests__/site.test.ts`, `node:sqlite`) — di luar perubahan hero ini
- Browser Playwright 1440×900 dan 900×700: dinding 16:9 dengan preview terlihat; klik LeafThrough dinding kanan; kartu mengupas ke tengah; overlay di pusat viewport (desktop cx/cy 720/450, narrow 450/350); tutup mengembalikan kartu ke dinding
- Iframe `/preview/leafthrough` di lingkungan lokal ini gagal memuat karena D1 env tidak lengkap; overlay tetap terbuka di pusat. Bukan bagian perbaikan kupas.
- Tidak deploy
