# Bugfix: kilatan 5 kartu cold load + panel section penuh

- **Tanggal:** 2026-12-25
- **Status:** Owner konfirmasi perbaikan. Log debug sudah dihapus. Belum commit, belum deploy.
- **Versi:** `APP_VERSION` 1.6.28

## Laporan owner

Cold load / refresh mode lorong sempat menampilkan 5 kartu demo berderet. Panel ikon bawah diminta penuh, tanpa bingkai/radius, tidak menutupi pil, ganti ikon dengan efek mengecil lalu melebar.

## Akar

`SpiralHero` mulai dari `fallback`, jadi `TemplateFallbackGrid` tampil di cat pertama sampai WebGL siap.

## Perbaikan

- Mode awal `pending`; grid hanya untuk reduced-motion, saveData, atau WebGL gagal.
- Panel full tanpa border/radius; pil tetap terlihat dan bisa ganti section; animasi scale.

## Verifikasi

- Cold load lokal: tidak ada grid 5 kartu; log mode `pending` lalu `webgl`.
- Panel Jaminan/FAQ penuh, pil terlihat, ganti ikon mengganti isi.
- `vitest` spiral-hero + landing-a11y + constants: 19/19 PASS.
- `npm run lint`: 0 error.
