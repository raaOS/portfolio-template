# Fitur: setting Warp Speed Picture Tunnel di Video Hero

- **Tanggal:** 2026-12-28
- **Status:** Terpasang lokal. Gaya hero di D1 tidak diubah. Belum commit/deploy.

## Keputusan owner

Panel Settings variasi 4 (screenshot) dipasang di CRUD Warp Speed Picture Tunnel dan harus mengubah lorong, bukan slider mati.

## Perubahan

- `HeroTunnelSettings` tersimpan di JSON `hero_style` bersama gaya dan setting spiral. Default mengikuti demo, `size` 20.
- GET/PUT `/api/admin/hero-style` membaca dan menulis `tunnel`. Nilai di luar batas ditolak.
- Video Hero menampilkan 25 slider berlabel Inggris (tunnel, pictures, focus, scroll) saat Warp Speed dipilih. Pratinjau memakai nilai itu langsung.
- Homepage memakai setting tersimpan hanya setelah Simpan.
- Blur meredupkan dan membesarkan gambar di luar pita tajam. Streak memanjangkan gambar saat terbang. Bukan blur cakram 17 tap dan bukan garis layar penuh dari demo asli.

## Verifikasi

- `npx tsc --noEmit` lulus.
- ESLint file yang disentuh lulus.
- Vitest: `heroStyleService`, route hero-style, panel Video Hero, scene tunnel, komponen tunnel. 6 tes panel lulus, termasuk slider `size` 20 → 40 yang ikut body simpan.
- CRUD di browser tidak terbuka: `/workspace/hero-videos` mengarah ke login. Gaya tersimpan tidak diubah.

## Batasan

- Homepage belum menampilkan tunnel sampai owner memilih Warp Speed Picture Tunnel dan menekan Simpan.
- Belum commit/deploy. Produksi tetap 1.6.30.
