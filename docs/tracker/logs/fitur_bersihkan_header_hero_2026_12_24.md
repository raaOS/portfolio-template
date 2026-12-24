# Fitur: Hapus CTA Pesan Header & Petunjuk Hero Storefront (v1.6.26)

- **Tanggal:** 2026-12-24
- **Status:** Selesai & terverifikasi lokal — `tsc --noEmit` 0 error, `eslint` file tersentuh 0 error/0 warning, `vitest run` **245/245 file / 1928/1928 test PASS**.
- **Ruang lingkup:** Homepage storefront publik (header dan hero stack). Tidak mengubah alur checkout maupun template.

## Permintaan Owner

> "hapus @pasted-image-2.png @pasted-image-1.png dan button pesan"

Dilanjutkan koreksi owner:

> "button dot dan grid jangan di hapus"

- Hapus tombol CTA **Pesan** biru di header (gambar 2) beserta tombol *Pesan Mulai* di sheet menu HP.
- Hapus pil petunjuk **"geser · ketuk lembaran untuk mencoba web live"** di hero stack (gambar 1).
- **Toggle pola latar Dot / Grid TETAP dipertahankan** sesuai koreksi owner (sempat dihapus di commit awal lalu dikembalikan).

## Perubahan

- `src/components/landing/LandingPage.tsx` — hapus tombol CTA header `Pesan` dan CTA sheet mobile; state `bgPattern` + toggle Dot/Grid (`wave-pattern-*`) tetap ada dan mengatur kelas `pattern-${bgPattern}` pada hero.
- `src/components/landing/MagazineShowcase.tsx` — hapus pil petunjuk statis "geser · ketuk lembaran untuk mencoba web live"; pil status "Menyiapkan demo live…" tetap muncul hanya saat `arming`.
- `src/components/landing/landing.css` — hapus aturan CSS tombol nav yang tak terpakai (`.wave-nav-cta`, `.wave-nav-sheet-cta`); CSS toggle pattern (`.wave-pattern-*`, `.pattern-grid`, `.wave-nav-center`) dipertahankan.
- `src/components/landing/__tests__/landing-a11y.test.tsx` — assert toggle Dot/Grid masih dirender, CTA header/sheet tidak ada, dan tautan checkout section bawah tetap ada.
- `src/components/landing/__tests__/magazine-orderable.test.tsx` — assert teks petunjuk "ketuk lembaran…" tidak dirender.
- `src/lib/constants.ts` — `APP_VERSION` 1.6.25 → **1.6.26**.
- `CHANGELOG.md` & `docs/tracker/INDEX_TRACKER.md` — catatan rilis 1.6.26.

## Verifikasi

- `npx tsc --noEmit` → 0 error.
- `npx eslint` file tersentuh → 0 error/0 warning.
- `npm test` → **245/245 file, 1928/1928 test PASS**.
