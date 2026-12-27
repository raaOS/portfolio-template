# Fitur: gambar copot seukuran area demo Live Web

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Gambar dinding yang sudah membesar disamakan dengan area demo 16:9 Live Web. Rasio tetap 16:9. Tidak diregangkan ke seluruh jendela Live Web.

## Perubahan

- `spiralLiveDemoSize.ts`: satu rumus ukuran demo untuk overlay Live Web dan target angkat.
- `SpiralHero.tsx`: saat klik, ukuran demo dikirim ke `beginLift`.
- `spiralCorridorScene.ts`: jarak angkat mengikuti lebar/tinggi target itu, bukan 72% layar.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 3 file / 18 tes PASS (`spiralLiveDemoSize`, `spiral-hero`, `landing-a11y`).
- Browser desktop 1920×1080: gambar Spatial Gallery yang diam terukur 1556×875. Area demo Live Web 1557×876. Selisih 1 px.
- Browser HP 390×844: gambar LeafThrough membesar hampir selebar layar, rasio 16:9. Live Web HP tetap penuh layar. Tutup: kartu kembali.

## Batasan

- Di desktop, panel info membuat area demo sedikit ke kiri. Gambar yang membesar tetap di tengah layar.
- Di HP, Live Web penuh layar; gambar 16:9 tidak bisa sama tinggi tanpa diregangkan.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
