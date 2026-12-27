# Fitur: Info Live Web tidak mengubah ukuran demo

- **Tanggal:** 2026-12-27
- **Status:** Terpasang lokal. Belum commit/deploy.

## Keputusan owner

Opsi A, plus Info dibuka-tutup secara halus. Live Web pertama muncul dengan Info tertutup. Gambar dinding membesar ke area demo penuh.

## Perubahan

- `SpiralHero.tsx`: Info desktop dan HP mulai tertutup. Ukuran demo tidak lagi dikurangi panel Info.
- Panel Info desktop meluncur dari kanan. Lembar Info HP naik sedikit. Keduanya memakai transform dan opacity 280ms. `prefers-reduced-motion` mematikan transisi.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint` file tersentuh lulus.
- Vitest: 3 file / 18 tes PASS.
- Browser desktop 1920×1080: Live Web OS Desktop terbuka tanpa panel Info. Area demo 1781×1002. Gambar dinding yang diam 1780×1001. Setelah Info diklik, panel terbuka dan ukuran demo tetap 1781×1002.
- Browser HP 390×844: Live Web terbuka tanpa lembar Info. Klik Info menampilkan lembar. Tutup: lorong kembali.

## Batasan

- Di desktop, Info yang terbuka menutup sisi kanan demo. Ukuran demo tidak berubah.
- Di HP, Live Web tetap penuh layar; gambar dinding tetap 16:9.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
