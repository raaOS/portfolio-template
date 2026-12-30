# Bugfix: jendela Live Web langsung tampil setelah gambar lorong mendarat

- **Tanggal:** 2026-12-28
- **Status:** Terpasang lokal. Belum commit/deploy.
- **Lanjutan dari:** [`analisis_jeda_copot_lorong_ke_live_web_2026_12_28.md`](analisis_jeda_copot_lorong_ke_live_web_2026_12_28.md)

## Keputusan owner

Opsi 1. Setelah gambar mendarat, jendela Live Web langsung tampil. Gambar tetap di kotak demo sampai iframe siap, lalu crossfade. Iframe tetap baru dimuat setelah angkat selesai.

## Perubahan

- `SpiralHero.tsx`: `onLiftComplete` membuka jendela Live Web dan mulai muat iframe. Crossfade iframe 280 ms baru jalan setelah pratinjau siap. Selama menunggu, latar kotak demo transparan supaya gambar dinding tetap terlihat. Indikator muat hanya untuk fallback tanpa gambar mendarat.
- `landing.css`: iframe memakai transisi opacity 280 ms; `prefers-reduced-motion` mematikannya.

## Verifikasi

- `npx tsc --noEmit` lulus.
- `npx eslint src` lulus.
- Vitest: 253 file / 1985 tes PASS.
- Browser desktop 1920×1080, OS Desktop: iframe `src` 850 ms, jendela mulai tampil 875 ms, iframe opacity masih 0 dan latar demo transparan di 1033 ms. Iframe `load` 1679 ms, fade iframe 1717 ms, settle 2008 ms. Frame angkat max 16,6 ms, tidak ada long task saat angkat. Info tertutup. Kanvas lorong tetap visible. Tutup: lorong kembali.
- Browser HP 390×844, LeafThrough: jendela mulai tampil 883 ms, iframe masih opacity 0 di 1041 ms. Frame angkat max 8,6 ms. Setelah settle, demo LeafThrough tampil, Info tertutup. Tutup: lorong kembali.

## Batasan

- Isi demo live tetap muncul setelah iframe siap. Yang dihilangkan adalah jeda diam tanpa jendela.
- Di HP, Live Web tetap penuh layar.
- Muat LeafThrough di HP pada uji ini 5741 ms; jendela sudah tampil sejak 883 ms.
- Belum commit/deploy. Produksi masih 1.6.30.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
