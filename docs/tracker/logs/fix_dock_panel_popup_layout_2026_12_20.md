# Perbaikan Layout Popup Pengaturan Ikon Panel Dock Workspace (v1.6.17)

- **Tanggal:** 2026-12-20
- **Status:** 🟢 Completed & terverifikasi lokal (`npx tsc --noEmit` 0 error, `npx eslint` 0 error pada `DockConfigForm.tsx`). **Belum deploy.**
- **Keluhan Owner:** Popup pengaturan ikon Dock (`Hubungi Saya` — toggle Publik, Ubah Nama, Ganti Ikon, Reset) menimpa deretan ikon Dock di bawahnya; minta posisi popup dinaikkan ke atas agar tidak menutupi Dock.

## Akar Masalah
- Bubble memakai `absolute bottom-24` relatif terhadap panggung pratinjau, sedangkan tinggi bilah Dock (ikon + indikator + padding) melebihi offset 96px tersebut sehingga bagian bawah popup menimpa baris ikon.

## Perubahan
- `src/app/workspace/system/components/DockConfigForm.tsx`:
  - Membungkus bubble dan bilah Dock dalam satu `div` relatif (`relative flex w-full flex-col items-center`).
  - Bubble diposisikan `absolute bottom-full left-1/2 z-30 mb-4 w-full max-w-md -translate-x-1/2` sehingga tepi bawahnya selalu 16px di atas tepi atas bilah Dock (bebas overlap untuk semua ukuran layar).
  - Tinggi minimum panggung dinaikkan `min-h-[320px]` → `min-h-[380px]` agar ruang popup (termasuk saat input ubah nama aktif) tetap utuh dan tidak menabrak label status di pojok kiri atas.
- `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md`, `src/lib/constants.ts` (`APP_VERSION` → `1.6.17`).

## Verifikasi
- `npx eslint src/app/workspace/system/components/DockConfigForm.tsx` — 0 error/0 warning.
- `npx tsc --noEmit` — 0 error.

## Catatan Handoff
- Bubble tetap `position: absolute` agar buka/tutup popup tidak menggeser tinggi halaman maupun tombol Simpan (`SaveActionBar`).
- Belum ada deploy.
