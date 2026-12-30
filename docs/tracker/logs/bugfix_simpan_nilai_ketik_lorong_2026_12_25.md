# Bugfix: simpan kunci lorong setelah ketik nilai

- **Tanggal:** 2026-12-25
- **Status:** Diperbaiki. Dicek di browser. Belum commit/deploy.
- **Gejala:** owner mencoba mengunci posisi, nilai diketik, Simpan terasa gagal.

## Akar

Kolom angka baru masuk draft saat Enter atau blur. Selama masih mengetik, slider belum berubah dan tombol **Simpan gaya hero** tetap nonaktif. Klik Simpan tidak mengirim apa pun.

API simpan sendiri bisa berhasil. Satu PUT tercatat ~11 detik; tombol sempat **Menyimpan…**.

## Perbaikan

Nilai yang sudah bisa dibaca langsung masuk draft saat diketik. Slider, pratinjau, dan tombol Simpan ikut berubah tanpa menunggu Enter.

## Verifikasi

- Tes panel: 4 lulus. Ketik 0 langsung menggeser slider dan mengaktifkan Simpan.
- `npm run lint`: exit 0.
- Browser: ketik −63 tanpa Enter, Simpan aktif, setelah simpan reload panel tetap kunci + −63%. Homepage menampilkan lorong menikung terkunci.

## File

- `src/app/workspace/desktop/panels/HeroVideosPanel.tsx`
- tes panel, `CHANGELOG.md`
