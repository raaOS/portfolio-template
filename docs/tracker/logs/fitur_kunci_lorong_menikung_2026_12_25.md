# Fitur: kunci lorong menikung

- **Tanggal:** 2026-12-25
- **Status:** Kode selesai. Pratinjau dicek di browser. Belum commit/deploy. Homepage belum memakai pose baru karena belum disimpan.
- **Keputusan owner:** opsi 2 — kunci menahan pose tersimpan + slider belokan dan naik-turun.

## Yang berubah

- Setting lorong menambah `poseX` dan `poseY` (−1..1, default 0). Data lama tanpa field ini jatuh ke 0.
- Saat kunci nyala, lorong memakai pose tersimpan dan mengabaikan kursor. Gulir tetap jalan. Pose 0 = lurus.
- Panel Video Hero: slider **Belokan terkunci** dan **Naik-turun terkunci**. Kekuatan belokan tetap bisa diatur. Simpan tetap eksplisit.

## Verifikasi

- Tes: 4 file, 29 tes lulus.
- `npm run lint`: exit 0.
- Browser `/workspace/hero-videos`: kunci nyala + belokan −80% menikungkan pratinjau; hover kanan tidak mengubah pose; naik-turun 60% menggeser lorong. Draft dikembalikan, tidak disimpan.
- Homepage lokal masih mengikuti kursor karena D1 belum diubah.

## File

- `src/lib/services/heroStyleService.ts`
- `src/components/landing/spiralCorridorScene.ts`
- `src/app/workspace/desktop/panels/HeroVideosPanel.tsx`
- tes service, route, panel
- `CHANGELOG.md`
