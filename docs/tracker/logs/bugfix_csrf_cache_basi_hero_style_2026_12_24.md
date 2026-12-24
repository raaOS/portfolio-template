# Bugfix: Simpan Gaya Hero Spiral Gagal — Cache Token CSRF Client Basi (v1.6.27)

- **Tanggal:** 2026-12-24
- **Status:** Selesai, terverifikasi lokal, **sudah di-commit & di-deploy ke produksi** (`makeitbetter.my.id`, Worker `portfolio-os-template` versi `43a0dd0c-7828-4f0c-bad7-fa9cb0f1e18e`, health `1.6.27`).
- **Ruang lingkup:** Utilitas CSRF client bersama (`src/lib/security/client-csrf.ts`) yang dipakai semua mutasi admin, termasuk panel **Video Hero**.

## Laporan Owner

> Memilih **Spiral Museum Ramp** di panel **Video Hero** lalu klik **Simpan gaya hero** tidak mengubah homepage storefront `/` (tetap gaya `stack`).

## Diagnosis (terverifikasi)

- Query D1 owner sebelum perbaikan: `platform_settings.hero_style = {"style":"stack","updatedAt":"2026-12-23T03:42:13.840Z"}` — klik simpan owner tidak pernah menulis ke D1.
- `GET /api/admin/hero-style` dengan cookie sesi valid → 200; `PUT` dengan sesi + CSRF valid → 200 dan homepage langsung berganti ke `spiral` (bukan masalah route/owner-mode/ISR).
- Reproduksi Playwright lokal (sebelum perbaikan): simpan pertama sukses (token CSRF A ter-cache di modul `client-csrf.ts`), lalu cookie `csrf_token` server diganti ke token B (simulasi cookie kedaluwarsa lalu diterbitkan ulang `/api/auth/check-auth`), klik simpan lagi → `PUT /api/admin/hero-style` **403** `{"error":"Invalid or missing CSRF token"}`; panel menampilkan error kecil itu dan homepage tetap `stack`.
- Akar masalah: `getWritableCsrfToken()` menyimpan `_cachedToken` di memori modul seumur tab dan tidak pernah diinvalidasi (`invalidateCsrfCache()` nol pemanggil), padahal cookie `csrf_token` (maxAge 2 jam) bisa diterbitkan ulang server setelah kedaluwarsa. Semua mutasi admin dari tab lama bisa terkena.

## Perbaikan

- `src/lib/security/client-csrf.ts` — `getWritableCsrfToken()` selalu membaca `document.cookie` segar; hapus cache modul (`_cachedToken`, `_cacheValid`) dan `invalidateCsrfCache()` yang tak terpakai.
- `src/lib/security/client-csrf.test.ts` (baru) — regresi: token cookie berubah → mengembalikan token terbaru; fallback saat cookie tidak ada.
- `src/lib/constants.ts` — `APP_VERSION` 1.6.26 → **1.6.27**.
- `CHANGELOG.md` — entri `[1.6.27]`.
- `docs/tracker/INDEX_TRACKER.md` — entri log ini.

## Verifikasi

- Reproduksi Playwright lokal setelah perbaikan: cookie CSRF diganti ke token B → `PUT` berikutnya memakai token B → **200** `{"success":true,"style":"spiral"}`; panel menampilkan "Gaya hero disimpan: Spiral Museum Ramp."
- Unit test terkait: `client-csrf.test.ts`, `HeroVideosPanel.test.tsx`, `hero-style/route.test.ts`, `heroStyleService.test.ts` → **4 file / 21 test PASS**.
- `npx tsc --noEmit` → 0 error.
- `npx eslint src/lib/security/client-csrf.ts src/lib/security/client-csrf.test.ts` → 0 error/0 warning.
- `npx vitest run` penuh → 245/246 file, 1929/1930 test PASS; satu timeout flaky `MagazineEditor.test.tsx` (5 dtk) lolos saat dijalankan ulang terpisah → **1 file / 6 test PASS**.
- Produksi (verifikasi awal): `PUT /api/admin/hero-style {"style":"spiral"}` ke `makeitbetter.my.id` → 200, `platform_settings.hero_style` = spiral, homepage `/` memuat `.spiral-hero-stage` + kanvas (HTTP 200, 0 console/page error).

## Commit & Deploy (2026-12-24)

- **Perapian riwayat:** seluruh perubahan lokal (4 commit belum push + 269 path WIP v1.6.12–v1.6.27) di-squash menjadi 1 commit rilis `a4da1ec` di atas `origin/main` (`341b37d`). Cadangan riwayat lama disimpan di branch lokal `backup/pre-squash-2026-12-24` (tidak di-push). `next-env.d.ts` dikembalikan ke versi produksi (bukan diff dev).
- **Pre-deploy gate (`npm run deploy`) lolos:** compat audit 0 blocker/0 review, `tsc --noEmit` 0 error, `eslint src` 0 error, `vitest` **246/246 file / 1930/1930 test PASS**.
- **Deploy Cloudflare:** `npm run deploy` → OpenNext build + `wrangler deploy` sukses ke Worker `portfolio-os-template` (version ID `43a0dd0c-7828-4f0c-bad7-fa9cb0f1e18e`, custom domain `https://makeitbetter.my.id`). Dev server lokal port 3000 dihentikan sebelum build.
- **Verifikasi produksi pasca-deploy:**
  - `GET https://makeitbetter.my.id/api/health` → `status: ok`, `version: 1.6.27`, `database: connected` (`cloudflare-d1`).
  - `GET https://makeitbetter.my.id/` → HTTP 200, HTML memuat `spiral-hero-stage` + kanvas Spiral.
  - `GET https://portfolio-os-template.m4keitbetter.workers.dev/api/health` → HTTP 200, `version: 1.6.27`.
