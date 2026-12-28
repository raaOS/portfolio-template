# Fitur: CRUD Video Hero pratinjau langsung + setting lorong

- **Tanggal:** 2026-12-25
- **Status:** Kode selesai, tes area tersentuh lulus. Panel CRUD belum dicek visual karena login workspace. Belum commit/deploy.
- **Versi:** `APP_VERSION` 1.6.29

## Permintaan owner

Opsi 2: kunci posisi kursor (gulir tetap), slider bend/climb/height/gap/depth, reset nilai sekarang. Layout Video Hero mengikuti Tata Letak Desktop dengan pratinjau langsung.

## Yang dikerjakan

- Setting lorong disimpan di JSON `hero_style.spiral`.
- Homepage membaca setting itu.
- Kunci kursor mematikan belokan, naik-turun, dan intro sapuan. Wheel/touch/keyboard tetap menggeser kartu.
- Panel: pratinjau kiri, kontrol kanan, rekaman tumpukan di bawah.

## Verifikasi

- `vitest` 6 file / 42 tes PASS.
- `eslint` file tersentuh 0. `npm run lint` exit 0.
- Homepage lokal: lorong spiral + canvas ada, fallback 0.
- Panel `/workspace/hero-videos` tertahan login. Belum diverifikasi visual.
