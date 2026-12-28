# Bugfix: bilah pratinjau device tertutup dock macOS

- **Tanggal:** 2026-12-25
- **Status:** Selesai lokal, sudah diverifikasi. Belum commit/deploy.
- **Laporan owner:** Saat `/preview/os-desktop` dibuka langsung di tab baru, bilah pratinjau mode device di bawah tertutup dock macOS. Lampiran: screenshot dock menimpa bilah Desktop/Tablet/HP.

## Akar

- `PreviewDeviceFrame` memakai `zIndex: 9999` dan posisi `bottom: 16` center.
- Dock OS memakai `Z_LAYERS.DOCK = 99_999` (hit-area `h-24` juga `99_999`) di posisi bawah-tengah yang sama, jadi dock dan hit-area-nya menutupi bilah pratinjau.
- Window runtime OS juga bisa naik sampai ~`900_000`, sehingga sekadar menaikkan sedikit di atas dock tetap bisa tertutup window.

## Perbaikan

- `src/components/templates/PreviewDeviceFrame.tsx`:
  - `PREVIEW_BAR_Z_INDEX = 1_000_001` (di atas dock `99_999`, dock popover `100_000`, boot `999_999`, critical modal `1_000_000`).
  - Prop opsional `hasBottomDock`: saat template punya dock bawah-tengah dan tampilan fullscreen (bukan mode frame), bilah dipindah ke `top: 48px` (menu bar OS 32px + jarak 16px). Template lain tetap `bottom: 16px`; mode Tablet/HP tetap di bawah bingkai.
- `src/app/preview/[template]/page.tsx`: kasus `os-desktop` merender `PreviewDeviceFrame` dengan `hasBottomDock`.
- `src/components/templates/__tests__/PreviewDeviceFrame.test.tsx`: tes z-index, posisi default bawah, posisi atas untuk template OS, dan kembali ke bawah saat pindah ke mode Tablet.

## File tersentuh

- `src/components/templates/PreviewDeviceFrame.tsx`
- `src/app/preview/[template]/page.tsx`
- `src/components/templates/__tests__/PreviewDeviceFrame.test.tsx`
- `docs/tracker/logs/bugfix_bilah_pratinjau_device_tertutup_dock_2026_12_25.md`
- `docs/tracker/INDEX_TRACKER.md`
- `docs/tracker/HANDOFF.md`
- `CHANGELOG.md`

## Verifikasi

- `npx vitest run src/components/templates/__tests__/PreviewDeviceFrame.test.tsx` — 3/3 PASS.
- `npx tsc --noEmit` — 0 error.
- `npx eslint src/components/templates/PreviewDeviceFrame.tsx src/components/templates/__tests__/PreviewDeviceFrame.test.tsx "src/app/preview/[template]/page.tsx"` — 0 error.
- Playwright lokal `http://localhost:3000/preview/os-desktop` viewport 1280×800: bilah di `y=48` (`x=486`, `w=308`, `h=39`, `z=1000001`), dock di `y=716` (`h=72`, `z=99999`) — tidak bertumpuk; screenshot dicek.

## Tidak diubah

- Shell OS (`src/components/os/**`), termasuk dock dan `Z_LAYERS`.
- Posisi bilah di template lain dan di dalam iframe `embed=1`.
