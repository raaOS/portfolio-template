# Bugfix: tahan Warp Speed jadi garis seperti variasi 4

- **Tanggal:** 2026-12-28
- **Status:** Terpasang lokal. Belum commit/deploy.

## Masalah

Owner menahan lorong dan efek cepat tidak sama dengan variasi 4. Gambar yang dikirim menunjukkan garis warna memancar dari titik lenyap. Kode sebelumnya hanya sedikit memanjangkan tiap kartu.

## Perubahan

- Saat terbang cepat, layar digambar ulang dengan 12 bacaan radial ke titik lenyap, rumus yang sama dengan `public/depth-scroll/js/field.js`.
- Panjang garis mengikuti slider streak. Garis muncul setelah streak delay.
- Setelah dilepas, garis memudar bersama kecepatan, lalu kartu kembali utuh.

## Verifikasi

- `npx tsc --noEmit` lulus. ESLint file yang disentuh lulus.
- Vitest scene, komponen tunnel, dan panel Video Hero: 3 file / 11 tes lulus.
- Homepage lokal sudah memakai Warp Speed Picture Tunnel. Tahan ~2 detik: kartu jadi garis dari tengah, mirip tangkapan variasi 4. Lepas: kartu kembali, petunjuk “Tahan untuk terbang cepat” muncul lagi.
- Warna garis lebih pucat daripada foto demo, karena asetnya tangkapan template yang banyak putih.

## Batasan

- Blur kedalaman cakram demo asli tetap tidak dipasang.
- Belum commit/deploy. Produksi tetap 1.6.30.
