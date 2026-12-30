# Fitur: nilai slider lorong bisa diketik

- **Tanggal:** 2026-12-25
- **Status:** Kode selesai. Dicek di browser. Belum commit/deploy. D1 tidak diubah.
- **Permintaan:** kolom persen di samping slider bisa diklik dan diketik, terutama supaya mudah ke 0%.

## Yang berubah

- Setiap slider setting lorong punya kolom angka. Klik, ketik, Enter atau klik di luar.
- Belokan/naik-turun terkunci memakai persen (−100..100). Ketik `0` = lurus.
- Nilai di luar batas di-clamp. Ketikan tidak valid dikembalikan. Escape membatalkan.

## Verifikasi

- Tes panel: 4 lulus, termasuk ketik 0 pada belokan terkunci.
- `npm run lint`: exit 0.
- Browser: ketik −68 lalu Enter menikungkan lorong; ketik 0 mengembalikan lurus. Draft dikembalikan, tidak disimpan.

## File

- `src/app/workspace/desktop/panels/HeroVideosPanel.tsx`
- `src/app/workspace/desktop/panels/__tests__/HeroVideosPanel.test.tsx`
- `CHANGELOG.md`
