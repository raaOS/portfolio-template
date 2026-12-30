# Fitur: hero variasi 4 Warp Speed Picture Tunnel

- **Tanggal:** 2026-12-28
- **Status:** Terpasang lokal. Belum dipilih di D1. Belum commit/deploy.

## Keputusan owner

Variasi 4 Depth Scroll (`index4.html`, Warp Speed Picture Tunnel) jadi pilihan ketiga di Video Hero, di samping Tumpukan Demo dan Spiral Museum Ramp. Gambar Codrops diganti 5 aset demo template yang sama (poster Video Hero, atau tangkapan template).

## Perubahan

- Gaya hero `tunnel` di `heroStyleService` dan panel Video Hero.
- `TunnelHero` + `tunnelHeroScene`: lorong WebGL, belok ke kursor, tahan untuk terbang cepat, klik gambar membuka Live Web.
- Layar sempit, hemat data, reduced-motion, atau WebGL gagal → grid 5 kartu yang sama.

## Verifikasi

- `npx tsc --noEmit` lulus.
- ESLint file yang disentuh lulus.
- Vitest area hero/tunnel: 5 file / 27 tes lulus.
- Browser desktop: lorong hitam berisi tangkapan 5 template, petunjuk “Tahan untuk terbang cepat”. Klik kartu OS Desktop membuka Live Web (Desktop / Tablet / HP, Info, Pesan).
- Browser HP 390×844: grid 5 gambar template, tanpa kanvas WebGL.

## Batasan

- Bukan port shader WebGPU. Tidak ada blur kedalaman cakram dan tidak ada garis smear layar penuh. Gambar menjauh memudar, dan saat ditahan gambar membungkuk lalu memanjang.
- Semua kartu 16:9, karena aset demo template landscape.
- Lorong mengalir pelan tanpa dipegang, supaya homepage tidak membeku. Gulir di atas panggung tetap menggerakkan lorong.
- Gaya yang sedang tersimpan tidak diubah. Homepage baru berganti setelah Simpan di Video Hero.
- Belum commit/deploy.
