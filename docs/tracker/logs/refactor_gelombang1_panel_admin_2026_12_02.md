# Refactor Gelombang 1: 4 Panel Admin Overload Dipecah (v1.3.101, 2026-12-02)

## Latar Belakang

Owner meminta analisis file yang jumlah barisnya sudah overload dan bisa dipecah tanpa merusak logika. Hasil scan 841 file TS/TSX di `src`:

| Ambang | Jumlah file |
|---|---|
| ≥ 1.000 baris | 2 |
| ≥ 800 | 5 |
| ≥ 600 | 17 |
| ≥ 500 | 29 |
| ≥ 400 | 41 |

Dari 41 file ≥400 baris: **22 aman dipecah**, 6 butuh test penjaga, 2 hibrida, **6 terlarang** (AGENTS.md §3a/§3b: `Window.tsx`, `InfiniteCanvasView.tsx`, `BackgroundUploadContext.tsx`, `explorerService.ts`, `MusicPlayerContext.tsx`, `Dock.tsx`), 2 ditunda (§3c: `DesktopEnvironment.tsx`, `ExplorerWindow/index.tsx`), 2 file test.

Eksekusi dimulai dari **Gelombang 1** (risiko terendah: panel admin presentational, tanpa logika inti terproteksi).

## Hasil Gelombang 1 (batch pertama — 4 file)

| File | Sebelum | Sesudah | Modul baru |
|---|---|---|---|
| `src/app/admin/system/components/WallpaperManager.tsx` | 870 | 496 | `wallpaper/wallpaperUploadConfig.ts` (178), `wallpaper/WallpaperEncodeSettings.tsx` (113), `wallpaper/WallpaperUploadZone.tsx` (73) |
| `src/app/admin/desktop/panels/OrdersPanel.tsx` | 819 | 437 | `orders/ordersPanelTypes.ts` (116), `orders/OrderCard.tsx` (147), `orders/CreateOrderForm.tsx` (128) |
| `src/app/admin/desktop/panels/CouponsPanel.tsx` | 711 | 256 | `coupons/couponTypes.ts` (111), `coupons/CouponTable.tsx` (114), `coupons/CouponForm.tsx` (285) |
| `src/app/admin/desktop/AdminMenuBar.tsx` | 564 | 357 | `adminMenuBar/cacheClear.ts` (72), `adminMenuBar/useOnlineStatus.ts` (35), `adminMenuBar/AdminMenuBarStatusButtons.tsx` (125) |

Total: 2.964 → 3.043 baris (**+79**). Kenaikan hanya dari `export`/tipe yang ikut pindah — refactor tidak mengurangi total kode.

## Aturan yang Dipegang

- **Tanpa perubahan logika**: blok dipindah apa adanya. Satu-satunya penulisan ulang yang disengaja: label template order (`spatial-gallery` → "3D Spatial Gallery", `infinite-canvas` → "Infinite Canvas", lainnya → "macOS Desktop") diekstrak ke `formatTemplateName()` — pemetaan nilainya identik dengan ternary asli.
- **State tetap di komponen induk**; subkomponen menerima props. Tidak ada state yang dipindah ke modul baru kecuali `isDragOver` di dropzone (memang hanya dipakai di sana).
- **API publik dipertahankan**: `WallpaperManager` tetap mengekspor default + `buildOptimizedUrl`, `PREVIEW_WIDTH`, `PREVIEW_HEIGHT`.
- **File terlarang tidak disentuh** (P2/P3/P5/P6/P7 + `Dock.tsx`).

## Gate

```
npx tsc --noEmit                       → 0 error
npx eslint <4 file + 4 folder baru>   → 0 error, 0 warning
npx vitest run                         → 159 file / 1382 test PASS
  (termasuk 78 test order/checkout/orderService)
```

Catatan insiden kecil saat verifikasi: worktree ini belum punya `node_modules`, jadi `npx eslint` sempat mengunduh ESLint 10 dan gagal. Disolusikan dengan junction `node_modules` → `C:\Users\USER\Documents\tamplate-portofolio\node_modules` (tidak masuk git).

ESLint `react-hooks/refs` menolak `ref={anchors.uploads}` (membaca ref lewat objek saat render). Perbaikan: ref dioper sebagai prop terpisah (`uploadsAnchorRef` dsb.) — perilaku sama, aturan React 19 terpenuhi.

## Sisa (belum dikerjakan)

Gelombang 1 belum tuntas. Sisa 8 file aman: `CanvasLeftDrawer.tsx` (661), `MagazineShowcase.tsx` (765), `ai/page.tsx` (614), `AdminExplorerClient.tsx` (598), `AdminFileUpload.tsx` (538), `ProjectMediaStage.tsx` (525), `SpatialInfoOverlay.tsx` (514), `ProjectEditorPanel.tsx` (504).

Gelombang 2 (butuh test penjaga): `orderService.ts` (1765), `orders/[orderId]/page.tsx` (905), `CheckoutForm.tsx` (842).
Gelombang 3 (paling hati-hati): `api/admin/upload/route.ts` (646), `api/admin/sites/route.ts` (532), `projectSqlService.ts` (565), `MagazineScene.ts` (797), `SpatialScene.tsx` (519).

## Catatan untuk AI Berikutnya

- Jangan gabungkan kembali 4 file ini; batas bloknya stabil.
- Menambah kontrol upload wallpaper → `wallpaper/`; kartu order → `orders/OrderCard.tsx`; kolom kupon → `coupons/CouponTable.tsx`; tombol status menubar → `adminMenuBar/`.
- **Jangan** pindahkan `handleClearCache` keluar dari `AdminMenuBar.tsx` tanpa izin: urutan 10 langkah + `pause(120)` + `canClose` adalah alur UX yang sudah teruji manual.
- `formatRupiah`/`formatDate` order dan `couponStatusLabel` adalah helper murni — aman dipakai ulang, jangan diduplikasi.
- Version bump ke **1.3.101**; **belum di-deploy**.
