# Tracker Log: Rename Teks UI & URL Route Admin → Workspace

**Status:** 🟢 Completed
**Mulai:** 2026-12-16
**Selesai:** 2026-12-16

## 🎯 Tujuan (Objective)
- Menghapus kata "Admin" dari teks UI yang terlihat pengguna/klien dan memindahkan URL route `/admin` (+ sub-route) menjadi `/workspace` (+ redirect `/admin` → `/workspace`) agar lebih sesuai dengan proyek portofolio desain grafis.
- Menjaga kode internal (`/api/admin/*`, `src/components/admin/*`, `useAdminAuth`, kunci `config.env`) dan kompatibilitas backward agar tidak menimbulkan regresi.

## 📋 Task List
- [x] Pindahkan `src/app/admin` → `src/app/workspace` dan perbarui semua import `@/app/admin` → `@/app/workspace`.
- [x] Pasang redirect `/admin` & `/admin/:path*` → `/workspace` & `/workspace/:path*` di `src/middleware.ts` dan `next.config.mjs`.
- [x] Perbarui `middleware/constants.ts`, `middleware/customer-auth.ts`, `tenantRoutes.ts`, `slugService.ts`, `robots.txt`, `preview/[template]/[action]`, `revalidatePath`, serta skrip/template onboarding ke `/workspace`.
- [x] Ganti seluruh teks UI "Admin" (MenuBar, Workspace desktop/popout, halaman login/lupa-password/reset-password/setup, storefront `/harga`, `/fitur`, `/cara-pesan`, `/panduan`, `/checkout`, `/syarat-ketentuan`, R2 wizard, email reset password, dan metadata halaman) menjadi **Workspace**.
- [x] Perbarui test unit & E2E serta verifikasi `tsc`, `eslint`, dan `vitest`.

## 📂 File yang Dimodifikasi (Modified Files)
- `src/app/workspace/**` (pindahan dari `src/app/admin/**`), beserta seluruh sub-halaman, `ClientAdminLayout.tsx`, `AdminAuthGuard.tsx`, `AdminMenuBar.tsx`, popout status, `registry.ts`, `login/`, `lupa-password/`, `reset-password/`, modal keamanan/password/koneksi.
- `src/middleware.ts`, `src/middleware/constants.ts`, `src/middleware/customer-auth.ts`, `next.config.mjs`.
- `src/lib/routing/tenantRoutes.ts`, `src/lib/services/slugService.ts`, `src/lib/services/passwordResetService.ts`, `src/lib/services/orderService.ts`.
- `src/app/api/admin/clear-cache/route.ts`, `src/app/api/admin/site-template/route.ts`, `src/app/api/projects/route.ts`, `src/app/api/projects/[id]/route.ts`, `src/app/api/projects/bulk/route.ts`, `src/app/api/templates/infinite-canvas/projects/route.ts`, `src/app/api/templates/os-desktop/projects/route.ts`.
- `src/app/(storefront)/{cara-pesan,fitur,harga,panduan}/page.tsx`, `src/app/checkout/CheckoutForm.tsx`, `src/app/syarat-ketentuan/page.tsx`, `src/app/setup/page.tsx`, `src/app/robots.txt/route.ts`, `src/app/preview/[template]/[action]/page.tsx`.
- `src/components/admin/**` (import `@/app/workspace` & `AdminErrorBoundary.tsx`), `src/components/layout/{LayoutClient,PageViewTracker}.tsx`, `src/components/os/core/GlobalDock.tsx`, `src/components/os/windows/{DesktopErrorBoundary,ExplorerWindow/ExplorerVideoPreview}.tsx`, `src/components/shared/Header.tsx`, `src/components/templates/infinite-canvas/components/{CanvasCenterpiece,CanvasControls}.tsx`, `src/components/landing/templates.ts`, `src/components/onboarding/R2ActivationWizard.tsx`, `src/contexts/BackgroundUploadContext.tsx`, `src/dictionaries/{id,en}.ts`.
- `scripts/onboarding/{client-deploy,cloud-manager,custom-domain,notify-online,server}.ts`, `scripts/onboarding/public/index.html`.
- `src/lib/constants.ts` (`APP_VERSION` → `1.5.4`), `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md`.
- Tes unit & E2E: `src/app/workspace/components/__tests__/ClientAdminLayout.test.tsx`, `src/app/api/projects/route.test.ts`, `src/app/api/projects/[id]/route.test.ts`, `src/components/templates/infinite-canvas/__tests__/CanvasControlsAndDrawer.test.tsx`, `src/lib/services/{orderService,passwordResetService}.test.ts`, `src/middleware/__tests__/customerAuth.test.ts`, `scripts/onboarding/{client-deploy,custom-domain}.test.ts`, `tests/e2e/{admin-crud,crud-flow}.spec.ts`.

## ✅ Verifikasi
- `npx tsc --noEmit`: 0 error
- `npm run lint` (`eslint src`): 0 error
- `npx vitest run`: **223 file / 1.760 tes PASS**

## 📝 Catatan untuk AI Selanjutnya (Handoff Notes)
- Route endpoint API (`/api/admin/*`), nama komponen internal (`src/components/admin/*`), `useAdminAuth`, serta key `config.env` (`ADMIN_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) sengaja dipertahankan agar tidak mengganggu kontrak internal.
- Jalur lama `/admin` dan `/admin/*` otomatis dialihkan ke `/workspace` dan `/workspace/*` melalui `src/middleware.ts` dan `next.config.mjs`.
