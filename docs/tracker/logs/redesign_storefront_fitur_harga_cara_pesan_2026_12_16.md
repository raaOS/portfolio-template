# Tracker Log: Storefront — Rombak Total UI/UX & Copywriting `/fitur`, `/harga`, `/cara-pesan` (v1.6.0, 2026-12-16)

**Status:** 🟢 Completed & diverifikasi browser desktop (`1440×900`) + HP (`390×844`) — **belum deploy**
**Tanggal:** 2026-12-16

## 🎯 Tujuan

Merombak total desain UI/UX dan copywriting 3 halaman publik storefront (`/fitur`, `/harga`, `/cara-pesan`) agar:
1. Bebas pola "AI slop" (mengacu `docs/agent-context/11_UI_UX_DESIGN_RULES.md` + `.unslop-anything/chart.md`), mencerminkan studio desain web modern dengan interaksi nyata & animasi ringan (`transform`/`opacity`, menghormati `prefers-reduced-motion`).
2. Copywriting menarik, jujur, tidak over-promise, selaras keputusan bisnis terkunci (owner yang membuatkan akun Cloudflare & memasang; klien hanya verifikasi kartu/PayPal bila ingin aktivasi penyimpanan foto/video 10 GB), dan ditulis dalam bahasa awam tanpa jargon IT.
3. Responsif di seluruh ukuran layar tanpa overflow horizontal.

## 🛠️ File yang Dibuat / Dimodifikasi

| File | Perubahan |
|---|---|
| `src/components/landing/public-pages.css` | Perlebar `.lp-main` ke `1080px` (dokumen legal `.lp-doc` tetap `72ch`) dan tambahkan sistem editorial `.sf-*` (hero split, segmented tabs, showcase stage, hairline matrix, pricing calculator, animated FAQ, 5-step journey, readiness checklist, CTA bar, responsif penuh). |
| `src/components/storefront/StorefrontMotion.tsx` | Komponen `Reveal` ringan berbasis `motion/react` + `useReducedMotion()`. |
| `src/components/storefront/FiturShowcaseClient.tsx` & `src/app/(storefront)/fitur/page.tsx` | Panggung interaktif 4 template, tur ruang kelola 4 tab dengan slider `layoutId`, blok kontras media ringan & batas jujur. |
| `src/components/storefront/HargaShowcaseClient.tsx` & `src/app/(storefront)/harga/page.tsx` | Kalkulator bundel 1–4 template berbasis `getBasePrice()` + `getBundleTiers()` D1, tabel transparansi berbahasa awam, FAQ akordeon interaktif. |
| `src/components/storefront/CaraPesanShowcaseClient.tsx` & `src/app/(storefront)/cara-pesan/page.tsx` | Alur 5 langkah interaktif (label `Kamu` vs `Kami`, tombol navigasi langkah), checklist kesiapan dengan progress bar, penjelasan jujur tanpa kartu/PayPal. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.5.10` → `1.6.0` + catatan rilis `[1.6.0]`. |

## ✅ Verifikasi

- `npx eslint src/components/storefront src/app/(storefront)/fitur/page.tsx src/app/(storefront)/harga/page.tsx src/app/(storefront)/cara-pesan/page.tsx`: **0 error**.
- `npx tsc --noEmit`: **0 error**.
- `npx vitest run src/lib/constants.test.ts`: PASS.
- **Playwright Desktop (`1440×900`) & HP (`390×844`)** pada `/fitur`, `/harga`, `/cara-pesan`: **0 console error, 0 page error, 0 horizontal overflow** di seluruh 6 tampilan; tab template, tab ruang kelola, kalkulator bundel (2 template → hemat 10%), dan stepper 5 langkah diuji klik langsung dan diverifikasi via screenshot.
