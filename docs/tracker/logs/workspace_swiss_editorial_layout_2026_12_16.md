# Tracker Log: Workspace — Layout Swiss Editorial + Sidebar Ramping

**Status:** 🟢 Completed
**Mulai:** 2026-12-16
**Selesai:** 2026-12-16

## 🎯 Tujuan (Objective)
- Mengganti tampilan 4 jendela macOS 2×2 di `/workspace` (yang menyisakan banyak ruang kosong pada template dengan sedikit modul) menjadi layout **Swiss Editorial + Sidebar ramping yang bisa di-collapse + ruang kerja penuh**, netral (tidak terikat gaya macOS), dan bebas pola AI slop.

## 📋 Task List
- [x] Refactor `useAdminDesktop` ke model single-focus (`zones` terurut kreatif, `activeAppId` turunan, `selectApp` + `actions.openApp` untuk deep-link).
- [x] Bangun `AdminDesktopShell` bergaya Swiss Editorial dengan sidebar `232px` ↔ `56px` (persisted di `localStorage`), pemilih konteks template di sidebar, dan drawer mobile responsif (`Escape` + backdrop button).
- [x] Perbarui `AdminMenuBar` menjadi top bar 44px solid dengan breadcrumb (`Zona / Modul`), indikator template saat sidebar diciutkan, serta popout status/pengaturan/logout.
- [x] Sederhanakan `WindowContentRenderer` (hapus folder grid, tambah mode *full-bleed* untuk `magazine` & `canvas`).
- [x] Hapus file mati `AdminWindowFrame.tsx` dan `AdminTaskbar.tsx`, perbarui `ClientAdminLayout.tsx`, CSS `admin-desktop.css`, dan unit test.
- [x] Tambah animasi smooth sidebar (`236px` ↔ `56px` tanpa ikon melompat, mobile drawer + backdrop fade), custom Swiss Editorial `TemplateDropdown` (`motion/react`), dan animasi transisi panel di `WindowContentRenderer`.
- [x] Perbaiki UI/UX slop & emoji di seluruh CRUD: `AdminButton`, `AdminModal`, `ConfirmDialog`, `AdminHeader`, `AdminTable`, `AdminLoading`, `ActivityLogModal`, `ChangePasswordModal`, `IconPickerModal`, `ProjectWindowModal`, `ProjectAIHelper`, `ProjectMediaStage`, `ProjectSoftwarePickerModal`, `ProjectCardSkeleton`, `MediaPickerModal`, `PreviewDialog`, `ProfilePanel`, `SkillsPanel`, `AppearancePanel`, `WidgetsPanel`, `NotificationsPanel`, `OrdersPanel`, `BackupPanel`, `ActivityLogPanel`, `HeroVideosPanel`, `TestimonialCard`, dan status popout (`DatabasePopout`, `NetworkPopout`, `UploadsPopout`).
- [x] Verifikasi `unslop-anything` (`noticeable` 17 → 5 false-positive terverifikasi; `emoji-icon` 0, `transition-all` 0, `glow-shadow` 0), `tsc`, `eslint`, dan `vitest`.

## 🐛 Bug & Perbaikan (Bug Tracker)
- **Area kanan Workspace kosong (top bar + konten tidak tampil, halaman ikut scroll):**
  - **Penyebab:** baris 1 `admin-desktop.css` berisi teks nyasar `LURUH` sebelum komentar pembuka, sehingga selector pertama terbaca `LURUH .ws-shell` dan aturan layout `.ws-shell` (fixed + flex) gugur. Sidebar tampil di aliran normal, kolom konten terdorong ke bawah layar. CSS tidak ikut `tsc`/`eslint`, jadi lolos gate.
  - **Perbaikan:** hapus teks nyasar di baris 1. File CSS lain di `src/` dicek, tidak ada kasus serupa.

## 📂 File yang Dimodifikasi (Modified Files)
- `src/app/workspace/desktop/useAdminDesktop.ts` & `useAdminDesktop.test.ts`
- `src/app/workspace/desktop/AdminDesktopShell.tsx`
- `src/app/workspace/desktop/AdminMenuBar.tsx`
- `src/app/workspace/desktop/WindowContentRenderer.tsx`
- `src/app/workspace/desktop/admin-desktop.css`
- `src/app/workspace/components/ClientAdminLayout.tsx` & `__tests__/ClientAdminLayout.test.tsx`
- Dihapus: `src/app/workspace/desktop/AdminWindowFrame.tsx`, `src/app/workspace/desktop/AdminTaskbar.tsx`
- `CHANGELOG.md` (1.5.6), `src/lib/constants.ts` (`APP_VERSION`), `docs/tracker/INDEX_TRACKER.md`.
