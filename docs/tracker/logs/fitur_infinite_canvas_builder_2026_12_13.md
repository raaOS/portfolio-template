# Infinite Canvas — CRUD Dirombak Menjadi Builder Editor (v1.5.0)

**Tanggal:** 2026-12-13
**Status:** ✅ Selesai & terverifikasi lokal — `tsc` 0, `eslint src` 0, **181 file / 1499 test PASS**, renderer publik di browser bersih. **Belum commit, belum deploy.**

## Permintaan owner

> "Rombak total CRUD untuk template infinite canvas; hapus mode admin & visitor karena CRUD-nya akan seperti CRUD LeafThrough yang tampilannya builder editor."

Keputusan owner: builder mengatur **tata letak + konten project**, **draft + publish**, impor data lama yang valid, pilih karya **manual maks 10**.

## Arsitektur

- Konten tetap milik CRUD lama (`projects`, `about`, dll.). Dokumen canvas hanya menyimpan **referensi `projectId` + tata letak**.
- Dokumen `InfiniteCanvasDoc`:
  - `cards[]`: `{ projectId, x, y, rotate, attachment? }`, urutan array = z-index.
  - `initialZoom` (0.4–1.5), `gridStyle` (`dots|grid|blank`).
- Storage di `site_settings`:
  - `infinite-canvas.layout.draft`
  - `infinite-canvas.layout.published`
  - `infinite-canvas.layout.version`
- Migrasi server-side (read-only saat GET) dari `about.desktopPreferences.iconPositions['canvas-*']` + `about.infiniteCanvasConfig.initialZoom`; clamp + fallback `createScatteredLayout`.

## File baru

**Domain & service**
- `src/lib/infinite-canvas/{types,layout,attachments,schema,migrate}.ts`
- `src/lib/services/infiniteCanvasLayoutService.ts`
- `src/app/api/admin/infinite-canvas/{route,publish/route,reset/route}.ts`

**Builder**
- `src/components/admin/canvas-editor/CanvasEditor.tsx`
- `EditorStage.tsx`, `EditorCard.tsx`, `CardList.tsx`, `Inspector.tsx`
- `ProjectPickerModal.tsx`, `PreviewDialog.tsx`
- `hooks/useCanvasAutosave.ts`
- `src/app/admin/desktop/panels/CanvasEditorPanel.tsx`
- `src/app/admin/system/canvas/page.tsx`

**Test**
- `src/lib/infinite-canvas/__tests__/canvasDoc.test.ts`
- `src/lib/services/__tests__/infiniteCanvasLayoutService.test.ts`
- `src/app/api/admin/infinite-canvas/__tests__/route.test.ts`
- `src/components/admin/canvas-editor/__tests__/CanvasEditor.test.tsx`

## Perubahan kunci

- App admin **“Canvas”** ditambahkan (`templateScope: ['infinite-canvas']`, `ownerVisible: true`), `APP_ROUTE_MAP.canvas`, `PANEL_MAP.canvas`.
- `UseEditorHistory` digeneralisasi menjadi `<T>` (dipakai editor canvas & magazine).
- API GET/PUT/publish/reset: auth `validateSiteMutationRequest`, CSRF middleware, batas body 256 KB, `baseVersion` → 409, audit, revalidate `/` & `/preview/infinite-canvas` pada publish.
- Builder: pilih manual maks 10 karya, drag posisi, rotate, tempelan, layer, zoom awal, grid, undo/redo, autosave, Pratinjau, Publish, Reset (published/legacy/scaffold), dan **Edit konten project** memakai `ProjectForm` yang sudah ada (modal).
- Renderer publik (`InfiniteCanvasRenderer`) + `CanvasProject` jadi **read-only**: prop `doc` published; fallback 10 karya kanonis bila belum publish. Dihapus: `useAdminAuth`, `CanvasAdminBar`, drag/rotate/tempelan admin, Simpan Posisi, localStorage posisi, prop `ignoreSavedPositions`.
- Halaman `/` dan `/preview/infinite-canvas` memuat `getPublishedCanvasSafe(SITE_ID)`.
- File lama dihapus: `canvasBounds.ts`, `canvasLayout.ts`, `canvasAttachments.ts`, `CanvasAdminBar.tsx`.

## Bukti

- `tsc` 0, `eslint src` 0, **181 file / 1499 test PASS** (test mode admin lama diganti test published document).
- Browser `/preview/infinite-canvas`: 10 kartu + 10 frame, **0** teks “Mode Admin”, **0** slider, 0 console/page error.
- Smoke test builder: load draft, 2/10 kartu, toolbar Publish, picker hanya menawarkan project yang belum dipakai, inspector muncul saat kartu dipilih.

## Batasan / lanjutan

- Pratinjau builder memakai stage editor (bukan chrome publik penuh).
- Konten project diedit lewat modal `ProjectForm`; inline inspector konten belum dibuat.
- Project yang dihapus/draft setelah dipilih akan ditolak saat publish; renderer menyaring project yang tidak ada.
- Data lama `about.desktopPreferences`/`infiniteCanvasConfig` tidak dihapus (dipakai os-desktop & migrasi), hanya tidak lagi ditulis oleh kanvas.
- Preview published `/preview/infinite-canvas` menampilkan versi published; draft hanya lewat Pratinjau builder.
- Deploy menunggu izin owner.
