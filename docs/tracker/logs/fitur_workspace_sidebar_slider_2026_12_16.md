# Tracker Log: Workspace — Animasi Slider Sidebar & Transisi Konten (v1.5.9, 2026-12-16)

**Status:** 🟢 Completed — `vitest`, `eslint`, `tsc` 0 error. **Belum deploy.**
**Tanggal:** 2026-12-16

## 🎯 Tujuan

Menambahkan animasi slider yang halus dan ringan (GPU-only `transform` + `opacity`, menghormati `prefers-reduced-motion`) saat berpindah menu di sidebar Workspace untuk seluruh template CRUD, serta animasi muncul yang halus saat konten panel ditampilkan.

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `src/app/workspace/desktop/AdminDesktopShell.tsx` | Bungkus `<nav>` dengan `LayoutGroup id="ws-sidebar-nav"` dan tambahkan `<motion.span layoutId="ws-nav-active-pill">` dengan transisi pegas ringan (`stiffness: 460, damping: 36, mass: 0.7`, atau `duration: 0` saat `prefersReducedMotion`). |
| `src/app/workspace/desktop/admin-desktop.css` | Set `.ws-nav-item` `position: relative`, tambahkan `.ws-nav-active-pill` di `z-index: 0`, dan naikkan `.ws-nav-icon`/`.ws-nav-text` ke `z-index: 1`. |
| `src/app/workspace/desktop/WindowContentRenderer.tsx` | Haluskan animasi masuk konten utama (`opacity: 0→1, y: 8→0, scale: 0.996→1`, 220 ms). |
| `src/components/admin/canvas-editor/ContentWorkspace.tsx` | Tambahkan `LayoutGroup id="canvas-content-nav"` + slider `<motion.span layoutId="canvas-nav-active-pill">` di sidebar *Konten situs*, serta `<motion.div key={panel}>` untuk animasi masuk konten panel. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.5.8` → `1.5.9` + catatan rilis `[1.5.9]`. |

## ✅ Verifikasi

- `npx vitest run src/app/workspace/desktop src/components/admin/canvas-editor src/lib/constants.test.ts`: PASS.
- `npx eslint src/app/workspace/desktop/AdminDesktopShell.tsx src/app/workspace/desktop/WindowContentRenderer.tsx src/components/admin/canvas-editor/ContentWorkspace.tsx src/lib/constants.ts`: 0 error.
- `npx tsc --noEmit`: 0 error.
