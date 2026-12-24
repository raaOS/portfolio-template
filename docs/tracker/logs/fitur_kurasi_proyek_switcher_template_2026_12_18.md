# 1 Gudang Konten Bersama + Kurasi Proyek per Template, Folder Aset R2 Rapi, & Self-Service Template Switcher + Upsell (v1.6.13, 2026-12-18)

## Ringkasan
Menyelesaikan Permasalahan 1 (pemisahan aset & kurasi proyek antartemplate dalam 1 database D1 dan 1 bucket R2) dan Permasalahan 2 (fitur self-service template switcher dengan upsell Opsi B untuk template yang belum dibeli), dilanjutkan audit adversarial independen (§9) beserta perbaikan 10 temuan keamanan dan race condition. Permasalahan 3 (skema patungan/bagi template antar pembeli) sengaja ditahan sesuai arahan owner.

## Perubahan Utama

### 1. Kurasi Proyek per Template (`visibleTemplates`) — Permasalahan 1A
- `src/lib/templates/projectVisibility.ts` — Helper `VALID_TEMPLATE_IDS`, `normalizeVisibleTemplates`, `isProjectVisibleInTemplate`, `filterProjectsForTemplate` (kosong/`undefined` = tampil di semua template).
- `src/types/projects.ts`, `src/lib/validations/project.ts`, `src/lib/services/project/projectSqlService.ts`, `src/lib/mappers/projectMapper.ts` — Dukungan metadata `visibleTemplates` pada CRUD proyek dan pembersihan nilai lama saat dikembalikan ke semua template.
- Penegakan filter pada seluruh jalur publik (`src/app/page.tsx`, `src/app/(site)/projects/page.tsx`, `src/app/(site)/projects/[slug]/page.tsx`, `src/app/preview/[template]/page.tsx`, `src/app/preview/leafthrough/page.tsx`, `src/app/api/homepage/route.ts`, `src/app/api/projects/route.ts`, `src/app/api/projects/[id]/route.ts`, `src/app/api/templates/os-desktop/projects/route.ts`, `src/app/api/templates/infinite-canvas/projects/route.ts`, `src/components/home/IndexClientWithAutoUpdate.tsx`), sedangkan Workspace menampilkan semua proyek dengan filter & badge template (`ProjectTemplateVisibility.tsx`, `ProjectBasicInfo.tsx`, `ProjectCard.tsx`, `AdminProjectsClient.tsx`, `useProjectForm.ts`, `useAdminProjects.ts`).

### 2. Pemisahan Folder Aset R2 Rapi — Permasalahan 1B
- `src/lib/media/uploadHelpers.ts`, `src/app/api/admin/upload/route.ts`, `src/app/api/admin/upload/presign/route.ts`, `src/app/api/admin/upload/direct/route.ts` — Memisahkan folder bersama (`sites/<id>/projects/...`, `sites/<id>/profile/...`) dari folder template (`sites/<id>/templates/<templateKey>/...`), menjaga kompatibilitas path legacy (`sites/<id>/wallpapers/...`), validasi folder & entitlement sebelum `req.formData()`, serta dukungan `.glb`/`.gltf` hingga 50 MB di folder `models`.
- `src/app/workspace/content/components/ProfessionalSectionForm.tsx`, `src/components/admin/magazine-editor/MediaPickerModal.tsx`, `src/components/admin/magazine-editor/Inspector.tsx`, `src/components/admin/canvas-editor/Inspector.tsx` — Mengarahkan tujuan upload sesuai konteks (`profile`, `templates/leafthrough/media`, `templates/infinite-canvas/media`).
- `src/app/api/admin/storage-stats/categoryStats.ts`, `src/app/api/admin/storage-stats/route.ts` — Mendukung `extraPrefixes` (menggabungkan prefix wallpaper lama & baru) dan kategori `templateMedia` pada deployment tenant.

### 3. Self-Service Template Switcher + Upsell Opsi B — Permasalahan 2
- `src/app/api/admin/site-template/route.ts`, `src/lib/admin/siteRequestContext.ts` — `GET` mengembalikan `ownedTemplates` + data `upsell`, sedangkan `PATCH` mengganti `sites.active_template_key` dengan rate limit 20/menit, CSRF/origin check, fail-closed `templateEntitlementsService.hasAccess` (`403`/`503`), cek `sites.status === 'active'`, `UPDATE` + readback verify, `audit_logs`, dan revalidasi rute termasuk `/preview/*`.
- `src/app/workspace/desktop/useActiveTemplate.ts`, `src/app/workspace/desktop/AdminDesktopShell.tsx`, `src/app/workspace/desktop/AdminMenuBar.tsx`, `src/app/workspace/desktop/admin-desktop.css` — Dropdown template untuk klien (owned + seksi terkunci Opsi B dengan ikon `Lock` & tautan **"Beli gaya ini"**), banner aktivasi **Pratinjau** / **Aktifkan di Website**, penguncian `activatingRef`, sinkronisasi lintas tab, serta perlindungan tombol terhadap template terkunci.
- `docs/operations/template-purchase-flow.md` — Menyelaraskan dokumentasi operasional terhadap keputusan owner 2026-12-18 (switcher self-service terbatas entitlement).

### 4. Review Adversarial & Uji Regresi
- Seluruh 10 temuan review adversarial independen (subagent `Adversarial Security Reviewer`) telah diperbaiki dan dikunci tes unit/route: `projectVisibility.test.ts`, `uploadHelpers.test.ts`, `site-template/route.test.ts`, `upload/route.test.ts`, `presign/route.test.ts`, `direct/route.test.ts`, `projectSqlService.test.ts`, `api/projects/route.test.ts`, `api/projects/[id]/route.test.ts`, `api/homepage/route.test.ts`, `templateProjects.route.test.ts`, dan `useActiveTemplate.test.ts`.

### 5. Penegasan Lisensi Paket Bundel (Permasalahan 3 — Copy Legal & FAQ)
- `src/components/storefront/HargaShowcaseClient.tsx` & `src/app/syarat-ketentuan/page.tsx` (§6) — Menambahkan penegasan bahwa paket bundel 2–4 gaya template berlaku untuk 1 website/domain (1 pemilik) sebagai opsi ganti tampilan dan tidak dapat dipecah, dipindahkan, atau dibagi ke website maupun pihak lain.

### 6. Mode Cuti Storefront via Telegram (`/cuti`)
- `src/lib/services/vacationModeService.ts` (+ `vacationModeService.test.ts`) — Penyimpanan status Mode Cuti di `platform_settings` (`storefront_vacation_mode`, cache 60 dtk, sanitasi pesan maks 240 karakter).
- `src/app/api/telegram/webhook/route.ts` (+ `route.test.ts`) — Perintah `/cuti`, `/cuti on [pesan]`, `/cuti off`, dan tombol inline `vacation_on`/`vacation_off` khusus `TELEGRAM_ADMIN_CHAT_ID` (fail-closed 403) + `revalidatePath('/harga')` & `revalidatePath('/checkout')`.
- `src/components/storefront/VacationModeBanner.tsx`, `src/app/(storefront)/harga/page.tsx`, `src/components/storefront/HargaShowcaseClient.tsx`, `src/app/checkout/page.tsx`, `src/app/checkout/CheckoutForm.tsx` — Menampilkan banner jadwal operasional secara otomatis saat Mode Cuti aktif.
