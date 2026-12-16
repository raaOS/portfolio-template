# Tracker Log: Workspace — Satu Template dalam Satu Waktu

**Status:** 🟢 Completed
**Mulai:** 2026-12-16
**Selesai:** 2026-12-16

## 🎯 Tujuan (Objective)
- Owner bingung karena satu tampilan CRUD memuat app 4 template yang hanya dibedakan label chip per ikon. Pola label tidak skala untuk 20+ template.
- Solusi (disetujui owner): Workspace menampilkan satu template dalam satu waktu, label per ikon dihapus, diganti penanda konteks di menubar.

## 📋 Task List
- [x] Hapus chip `getTemplateScopeLabel` di grid folder zona.
- [x] Tambah `viewTemplate` + `setViewTemplate` di `useActiveTemplate` (override owner di localStorage `workspace:view-template`, divalidasi `isTemplateKey`; klien selalu = template aktif).
- [x] Pemilih konteks di menubar (`<select>` untuk owner, teks untuk klien).
- [x] Filter Workspace owner ketat per template; hapus `ownerVisible` (type, registry, filter, test).
- [x] Saat konteks berganti, jendela zona/app yang tidak relevan ditutup (`layoutZones`).

## 📂 File yang Dimodifikasi (Modified Files)
- `src/app/workspace/desktop/templateScope.ts` — `filterZonesByTemplate(zones, template)` tanpa param ownerMode; `TEMPLATE_NAMES`, `TEMPLATE_KEYS`, `isTemplateKey`; `getTemplateScopeLabel` dihapus.
- `src/app/workspace/desktop/useActiveTemplate.ts` — store override owner (`useSyncExternalStore` + localStorage).
- `src/app/workspace/desktop/useAdminDesktop.ts` — pakai `viewTemplate`; prune jendela di luar konteks.
- `src/app/workspace/desktop/WindowContentRenderer.tsx` — pakai `viewTemplate`; chip label dihapus.
- `src/app/workspace/desktop/AdminMenuBar.tsx`, `admin-desktop.css` — penanda/pemilih konteks.
- `src/app/workspace/desktop/types.ts`, `registry.ts` — `ownerVisible` dihapus.
- Test: `templateScope.test.ts`, `registry.test.ts`, `useAdminDesktop.test.ts`.
- `CHANGELOG.md` (1.5.5), `src/lib/constants.ts` (`APP_VERSION`).

## 📝 Catatan untuk AI Selanjutnya (Handoff Notes)
- Menambah template baru: tambahkan key di `TemplateScope` (`types.ts`) + nama di `TEMPLATE_NAMES`. Jangan kembalikan label per ikon.
- Pilihan konteks owner hanya tampilan; template aktif situs tetap diubah lewat portal `PENGELOLA_KLIEN.bat` / `npm run client:template`.
- Folder `src/app/workspace` hasil `Move-Item` (sesi rename sebelumnya) belum di-`git add`; `git mv` gagal karena izin. Owner perlu `git add -A` saat commit.
