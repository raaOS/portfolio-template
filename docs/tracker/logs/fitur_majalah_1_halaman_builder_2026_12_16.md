# Tracker Log: Majalah (LeafThrough) — CRUD 1 Halaman Editor Builder (v1.6.2, 2026-12-16)

**Status:** 🟢 Completed — `vitest`, `eslint`, `tsc` 0 error. **Belum deploy.**
**Tanggal:** 2026-12-16

## 🎯 Tujuan

Menyatukan seluruh CRUD template **Majalah (`leafthrough`)** ke dalam 1 halaman editor builder seperti **Infinite Canvas** (`CanvasEditor` + `ContentWorkspace`).

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `src/components/admin/canvas-editor/ContentWorkspace.tsx` | Tambah prop opsional `profileVariant?: 'default' \| 'canvas'` dan `navLabel?: string` agar dapat dipakai ulang oleh `MagazineEditor` tanpa duplikasi kode. |
| `src/components/admin/magazine-editor/MagazineEditor.tsx` | Tambah state `activeTab: 'editor' \| 'content'`, tombol switch `Editor` / `Konten` di header (gaya Minimal Brutalism `#CDF22B` + `#0D0D10`), sembunyikan kontrol kanvas (Undo/Redo/Zoom/Guides) saat di tab `Konten`, dan render `<ContentWorkspace profileVariant="default" navLabel="Konten majalah" />` di tab `Konten`. |
| `src/app/workspace/desktop/registry.ts` | Hapus `'leafthrough'` dari `templateScope` 7 app konten terpisah (`projects`, `profile`, `experience`, `skills`, `loader`, `notifications`, `contacts`) sehingga sidebar `leafthrough` hanya menampilkan 1 menu: **Majalah**. |
| `src/app/workspace/desktop/registry.test.ts` | Perbarui test scope app builder-managed (`infinite-canvas` & `leafthrough`). |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.6.1` → `1.6.2` + catatan rilis `[1.6.2]`. |

## ✅ Verifikasi

- `npx vitest run src/app/workspace/desktop src/components/admin/magazine-editor src/components/admin/canvas-editor src/lib/constants.test.ts`: PASS.
- `npx eslint src/components/admin/magazine-editor/MagazineEditor.tsx src/components/admin/canvas-editor/ContentWorkspace.tsx src/app/workspace/desktop/registry.ts src/app/workspace/desktop/registry.test.ts src/lib/constants.ts`: 0 error.
- `npx tsc --noEmit`: 0 error.
