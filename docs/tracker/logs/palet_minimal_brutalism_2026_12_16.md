# Tracker Log: Brand Palette Minimal Brutalism — Depan sampai Belakang CRUD (v1.6.1, 2026-12-16)

**Status:** 🟢 Completed & diverifikasi (`vitest`, `eslint`, `tsc`, browser visual check) — **belum deploy**
**Tanggal:** 2026-12-16

## 🎯 Palet Terkunci (Minimal Brutalism — Proporsi 75 / 15 / 7 / 3)

- **Latar minimalis (75%):** `#FFFFFF` (utama) / `#F8F8F6` (sekunder)
- **Tinta & struktur (15%):** `#0D0D10` (judul, border `1.5px`, blok kontras gelap), isi `#2E2E35`, sekunder `#64646E`
- **Aksen utama — Electric Cobalt (7%):** `#1E45FB` (tombol utama, indikator aktif)
- **Aksen sorotan — Acid Lime (3%):** `#CDF22B` (badge sorotan, pil aktif sidebar/nav, CTA di atas blok gelap `#0D0D10` — teks wajib `#0D0D10`)

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `.unslop-anything/chart.md` & `docs/agent-context/11_UI_UX_DESIGN_RULES.md` | Mengunci palet Minimal Brutalism & aturan kontras wajib. |
| `src/components/landing/landing.css` & `MagazineShowcase.tsx` | Latar `#FFFFFF`, aksen `#1E45FB`, tombol "Pesan" di bar demo `#CDF22B` / `#0D0D10`. |
| `src/components/landing/public-pages.css` & `HargaShowcaseClient.tsx` | Rombak token `.lp-shell` & `.sf-*` ke `#FFFFFF` + `#0D0D10` + `#1E45FB` + `#CDF22B` dengan border `1.5px` dan *hard offset shadow* pada CTA/pilihan aktif. |
| `src/app/checkout/CheckoutForm.tsx` | Rombak total tampilan checkout ke Minimal Brutalism putih (`#FFFFFF`, `#0D0D10`, `#1E45FB`, `#CDF22B`) tanpa mengubah logika checkout. |
| `src/app/workspace/desktop/admin-desktop.css`, `AdminButton.tsx`, `ContentWorkspace.tsx`, `ProfessionalSectionForm.tsx` | Terapkan latar putih bersih, pil aktif sidebar Acid Lime `#CDF22B` + border `#0D0D10`, serta tombol primer Cobalt `#1E45FB` + hard shadow `#0D0D10` di seluruh CRUD Workspace. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.6.0` → `1.6.1` + catatan rilis `[1.6.1]`. |

## ✅ Verifikasi

- `npx vitest run src/app/checkout/CheckoutForm.test.tsx src/components/landing src/app/workspace/desktop src/lib/constants.test.ts`: PASS.
- `npx eslint` seluruh file tersentuh: 0 error.
- `npx tsc --noEmit`: 0 error.
- Playwright visual check pada `/harga`, `/cara-pesan`, `/checkout` (`1440×900`): 0 console/page error, 0 overflow.
