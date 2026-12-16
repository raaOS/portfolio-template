# Tracker Log: Workspace — Pisahkan "Sistem Owner" ke Pilihan Dropdown Sendiri (v1.5.10, 2026-12-16)

**Status:** 🟢 Completed — `vitest`, `eslint`, `tsc` 0 error. **Belum deploy.**
**Tanggal:** 2026-12-16

## 🎯 Tujuan

Memindahkan zona **Sistem Owner** ke opsi tersendiri di dropdown pemilih konteks sidebar Workspace khusus owner, agar sidebar saat membuka CRUD template (`macOS Desktop`, `Infinite Canvas`, `Spatial Gallery`, `Majalah`) bersih dari menu operasional owner.

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `src/app/workspace/desktop/templateScope.ts` | Tambah `OWNER_SYSTEM_VIEW = 'owner-system'`, `WorkspaceViewKey`, `WORKSPACE_VIEW_NAMES`, `isWorkspaceViewKey()`, serta dukungan `OWNER_SYSTEM_VIEW` & opsi `{ separateOwnerSystem?: boolean }` pada `filterZonesByTemplate()`. |
| `src/app/workspace/desktop/useActiveTemplate.ts` | Dukung `WorkspaceViewKey` pada `viewTemplate`, `setViewTemplate`, dan persistensi `localStorage`. |
| `src/app/workspace/desktop/useAdminDesktop.ts` | Kirim `{ separateOwnerSystem: OWNER_DEPLOYMENT }` ke `filterZonesByTemplate()` sehingga zona `system` dipisah hanya pada deployment owner (klien tidak kehilangan Statistik/Log/Backup). |
| `src/app/workspace/desktop/AdminDesktopShell.tsx` | Tambah pemisah `.ws-dropdown-divider` + opsi **Sistem Owner** di `TemplateDropdown`, gunakan `WORKSPACE_VIEW_NAMES`. |
| `src/app/workspace/desktop/admin-desktop.css` | Tambah gaya `.ws-dropdown-divider`. |
| `src/app/workspace/desktop/templateScope.test.ts` | Tambah tes `OWNER_SYSTEM_VIEW`, `separateOwnerSystem`, dan `isWorkspaceViewKey`. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.5.9` → `1.5.10` + catatan rilis `[1.5.10]`. |

## ✅ Verifikasi

- `npx vitest run src/app/workspace/desktop src/lib/constants.test.ts`: PASS.
- `npx eslint src/app/workspace/desktop src/lib/constants.ts`: 0 error.
- `npx tsc --noEmit`: 0 error.
