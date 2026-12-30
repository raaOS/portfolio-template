# Merge cabang spiral-wall-demos-16x9 (konflik dengan main 1.6.40)

- **Tanggal:** 2026-12-30
- **Status:** Selesai di cabang `fix/cursor-spiral-wall-merge` (target push: `cursor/spiral-wall-demos-16x9-c6e3`). Belum deploy, main belum diubah.
- **Sumber konflik:** cabang Grok `cursor/spiral-wall-demos-16x9-c6e3` (2 commit di atas `8c97c99`) vs `origin/main` (1.6.40). Tujuh file konflik: `CHANGELOG.md`, `docs/tracker/HANDOFF.md`, `docs/tracker/INDEX_TRACKER.md`, `src/components/landing/SpiralHero.tsx`, `src/components/landing/landing.css`, `src/components/landing/spiralCorridorScene.ts`, `src/lib/constants.ts`.

## Keputusan resolusi

- Basis kode diambil dari `origin/main` (1.6.40) supaya logika terbaru tidak hilang: Video dinding, Live Web langsung tampil + crossfade 280 ms setelah `previewReady`, pengaturan lorong CRUD, `setHiddenImage`/`setLiftHeldVisible`, `onLiftComplete`/`onReturnComplete`, dan raycast klik gambar.
- Dari cabang dipertahankan: tombol kartu per instance 16:9 untuk dinding kiri dan kanan (pool 32 di `SpiralHero`, `sideIdx`/`poolIndex` di `PictureItem`), label/`aria-label`/`title` dinamis dari `alt` template, ambang kartu kecil `<36×28` tidak dibuat tab-stop, dan target instance tepat saat `beginLift` dipanggil dari tombol keyboard (bukan hanya salinan terbesar).
- Animasi kupas lama ke pusat layar tidak diambil karena bertentangan dengan perilaku 1.6.34–1.6.40 (kartu mendarat di kotak demo Live Web, bukan pusat layar). Efek angkat/kembali tetap memakai `beginLift`/`beginReturn` main.
- CSS: selector `.tunnel-*` milik main dipertahankan; tambahan `min-height: 0; min-width: 0` dari cabang dipertahankan di `.spiral-card-btn`. Selector `.is-peeling` dari cabang tidak dipakai karena state peeling tidak ada di perilaku main.
- Versi dinaikkan ke **1.6.41** (entri changelog baru di atas 1.6.40; `APP_VERSION` disamakan). Entri 1.6.28 lama dari cabang tidak diduplikasi karena nomor itu sudah dipakai main.
- Tracker: HANDOFF/INDEX basis main + catatan merge; log lama cabang `bugfix_hero_spiral_dinding_16x9_klik_kanan_2026_12_25.md` tetap disimpan.

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- `npx eslint src/components/landing/SpiralHero.tsx src/components/landing/spiralCorridorScene.ts` — bersih.
- `npx vitest run src/components/landing src/lib/constants.test.ts` — 10 file / 81 tes PASS.
- `npm test` — 256 file / 1999 tes PASS.
- Belum: cek browser visual dan deploy (tidak diminta owner).

## File tersentuh

- `src/components/landing/SpiralHero.tsx`
- `src/components/landing/spiralCorridorScene.ts`
- `src/components/landing/landing.css`
- `CHANGELOG.md`
- `src/lib/constants.ts`
- `docs/tracker/HANDOFF.md`
- `docs/tracker/INDEX_TRACKER.md`
- `docs/tracker/logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md`
