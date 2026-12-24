# Ganti Kontrol Warna Aksen Loader Deck Reveal Menjadi Warna Background (v1.6.19)

- **Tanggal:** 2026-12-20
- **Status:** 🟢 Completed & terverifikasi lokal (`npx tsc --noEmit` 0 error, `npx eslint` 0 error pada 8 file tersentuh, `vitest` `HomepageLoaderGate.test.tsx` + `adminCrud.test.ts` **66/66 PASS**). **Belum deploy.**
- **Keluhan Owner:** Di CRUD Loader Animasi bagian Deck Reveal, fungsi "Warna Aksen" diganti menjadi warna background — yang berubah harus latar dari loader Deck Reveal, bukan aksennya; aksen tidak perlu diubah.

## Akar Masalah
- DeckRevealLoader memakai warna latar `#ffffff` yang di-hardcode di overlay `.boot-loader` dan `boxShadow` patch reveal, sementara satu-satunya color picker di panel mengatur `accentColor` (counter & placeholder layer).
- Owner ingin color picker itu mengatur latar loader; aksen counter/placeholder tidak boleh ikut berubah.

## Perubahan
- `src/types/about.ts`: tambah `backgroundColor?: string` di `LoaderTemplateConfig`; `accentColor` tetap dipertahankan.
- `src/lib/validations/adminCrud.ts`: tambah validasi `backgroundColor` (hex valid, opsional) di `loaderTemplateConfigSchema`; `.strict()` tetap.
- `src/lib/loaderConfig.ts`: fallback root & leafthrough meneruskan `backgroundColor`.
- `src/components/shared/DeckRevealLoader.tsx`: prop baru `backgroundColor` (default `#ffffff`) dipakai untuk `background` overlay dan `boxShadow` patch reveal; aksen counter/placeholder/layer tidak diubah.
- `src/components/shared/HomepageLoaderGate.tsx`: meneruskan `config.backgroundColor` ke `DeckRevealLoader`.
- `src/app/workspace/system/components/LoaderManagerForm.tsx`: label & input "Warna Aksen" → "Warna Background" (`loader-background`), state/preview/root mirror memakai `backgroundColor` (default `#FFFFFF`); `accentColor` tetap di state & default untuk aksen.
- `src/data/about.json`: default `loaderConfig.backgroundColor: "#FFFFFF"`.
- Test: `src/components/shared/__tests__/HomepageLoaderGate.test.tsx` (mock meneruskan/menguji `backgroundColor` + fallback root) dan `src/lib/validations/__tests__/adminCrud.test.ts` (valid `backgroundColor` diterima, nilai invalid ditolak).
- `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md` (#43), `src/lib/constants.ts` (`APP_VERSION` → `1.6.19`).

## Verifikasi
- `npx eslint` pada 8 file tersentuh — 0 error / 0 warning.
- `npx tsc --noEmit` — 0 error.
- `npx vitest run src/components/shared/__tests__/HomepageLoaderGate.test.tsx src/lib/validations/__tests__/adminCrud.test.ts` — 2 file / **66 tes PASS**.

## Catatan Handoff
- Data lama yang sudah menyimpan `accentColor` tetap valid dan aksennya tidak berubah; tampilan lama tanpa `backgroundColor` tetap memakai latar putih `#ffffff`.
- Belum ada deploy.
