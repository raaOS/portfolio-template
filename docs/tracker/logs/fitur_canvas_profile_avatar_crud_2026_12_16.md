# Tracker Log: Infinite Canvas — CRUD Foto/Video Profil, Nama & Peran (v1.5.8, 2026-12-16)

**Status:** 🟢 Completed & diverifikasi (`vitest`, `eslint`, `tsc` 0 error) — **belum deploy**
**Tanggal:** 2026-12-16

## 🎯 Tujuan

Melengkapi CRUD khusus template **Infinite Canvas** (`CanvasEditor → Konten situs → Profil`) agar semua elemen pada kartu profil pop-up (`CanvasAboutModal`) dapat dikelola penuh:
1. Foto profil Polaroid pojok kanan atas mendukung **PNG, JPEG, WebP, GIF, dan Video (MP4/WebM)**.
2. Kolom khusus **Nama** (`hero.name`) dan **Peran / Profesi** (`hero.role`) tanpa mengubah form Profil milik template lain (`os-desktop`, `spatial-gallery`, `leafthrough`).

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `src/types/about.ts` | Tambah `name?`, `role?`, `avatarUrl?` pada `AboutHero`. |
| `src/lib/validations/adminCrud.ts` | Validasi `hero.name`, `hero.role`, dan `hero.avatarUrl` (hanya path relatif, `http(s)`, atau string kosong). |
| `src/lib/templates/dataMapper.ts` | Prioritaskan `hero.avatarUrl` sebelum fallback `backgroundTrail[0]`; `avatarUrl === ''` berarti kosong (inisial). |
| `src/components/admin/canvas-editor/ContentWorkspace.tsx` | Pass `variant="canvas"` ke `ProfilePanel`. |
| `src/app/workspace/desktop/panels/ProfilePanel.tsx` | Terima prop `variant?: 'default' | 'canvas'` dan teruskan `canvasMode` + `csrfToken` ke `ProfessionalSectionForm`. |
| `src/app/workspace/content/components/ProfessionalSectionForm.tsx` | Tambah blok *Identitas & Foto Profil* (khusus `canvasMode`): upload PNG/JPEG/WebP/GIF/MP4/WebM ke `/api/admin/upload?folder=assets/media`, pratinjau `<img>`/`<video>` 4:5, tombol hapus, serta input Nama & Peran. |
| `src/components/templates/infinite-canvas/components/CanvasAboutModal.tsx` | Gunakan `hero.name`, `hero.role`, `hero.avatarUrl`, dan render `<video>` otomatis saat `isVideoSource(avatarUrl)`. |
| `src/components/templates/infinite-canvas/components/CanvasLeftDrawer.tsx` | Sinkronkan `hero.name`, `hero.role`, `hero.avatarUrl`, dan dukungan `<video>`. |
| `src/components/templates/infinite-canvas/InfiniteCanvasRenderer.tsx` | Teruskan `hero.name` dan `hero.role` ke `resolveCanvasCenterpieceData`. |
| `src/components/templates/infinite-canvas/__tests__/CanvasProfileAvatar.test.tsx` | 4 tes unit baru (render video, render GIF + clear ke inisial, form `canvasMode`, validasi schema). |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.5.7` → `1.5.8` + catatan rilis `[1.5.8]`. |

## ✅ Verifikasi

- `npx vitest run src/components/templates/infinite-canvas src/app/api/about/route.test.ts src/components/admin/canvas-editor src/lib/constants.test.ts`: PASS.
- `npx eslint` seluruh file tersentuh: 0 error.
- `npx tsc --noEmit`: 0 error.
