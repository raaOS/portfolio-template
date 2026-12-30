# Fitur: tombol simpan berubah status

- **Tanggal:** 2026-12-25
- **Status:** Selesai lokal. Belum commit/deploy.
- **Permintaan:** opsi 1 — tombol Simpan biru berubah saat proses, isi hijau bergerak di dalam tombol tanpa persen, lalu hijau Tersimpan atau merah gagal plus alasan.

## Perubahan

- `SaveMorphButton` di `src/components/admin/SaveActionBar.tsx`: biru `#1E45FB` → isi hijau bergerak tanpa angka persen → hijau `#15803D` **Tersimpan** / merah `#DC2626` **Coba Lagi**.
- `SaveActionBar` memakai tombol itu dan membuang garis kilau bawah. Alasan gagal tetap tampil sebagai teks.
- Video Hero memakai tombol yang sama. Gagal simpan memakai `formatSaveError`.
- Simpan testimoni di `ChatPane` memakai tombol yang sama.
- `prefers-reduced-motion`: isi tombol diam, teks status tetap ada.

## Tidak diubah

- Tombol simpan mandiri yang belum memakai `SaveActionBar`: Harga Jual, Kupon, Pembayaran, form proyek, dan beberapa modal. Itu permukaan terpisah.

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- `npm run lint` — 0 error.
- `npm test` — **246 file / 1937 tes PASS**.
- Browser localhost: Video Hero: biru → **Menyimpan…** isi hijau → **Tersimpan**; gagal tiruan HTTP 500 → **Coba Lagi** + alasan. Dock: **Simpan Perubahan** → **Menyimpan pengaturan Dock…** → **Pengaturan Dock tersimpan**. HP 375 px: tombol muat, tidak overflow.
- Setting lorong dikembalikan: lock nyala, poseX -0.63, tinggi 75. Dock Projects dikembalikan tampil.

## Catatan

- Tidak ada persen 0–100. Isi hijau hanya tanda sedang jalan.
- Belum commit/deploy.
