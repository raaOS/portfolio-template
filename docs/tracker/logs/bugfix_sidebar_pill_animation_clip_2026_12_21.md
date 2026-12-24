# Perbaikan Animasi Slider Pil Navigasi Sidebar Workspace Terpotong (v1.6.22)

**Tanggal:** 2026-12-21  
**Status:** 🟢 Completed — `tsc --noEmit` 0 error, `eslint` 0 error, `vitest` `ClientAdminLayout.test.tsx` **4/4 PASS**, diverifikasi di browser. **Belum deploy.**

## Gejala

Saat berpindah tab di sidebar Workspace (atau membuka/menutup grup accordion), animasi pil sorotan lime (`layoutId="ws-nav-active-pill"`, Motion spring) selalu terlihat "kepotong" — hanya separuh pil yang tampak di batas tombol asal/tujuan.

## Akar Masalah

`.ws-nav-item` memiliki `overflow: hidden`. Elemen `motion.span.ws-nav-active-pill` berada di dalam tombol dan saat animasi layout berjalan ia digerakkan dengan `transform` keluar dari kotak tombol tujuan menuju posisi tombol asal (atau sebaliknya). Karena tombol pemilik pil adalah ancestor terdekat dengan `overflow: hidden`, seluruh bagian pil di luar area tombol langsung terpotong pada setiap frame animasi.

## Perbaikan (`src/app/workspace/desktop/admin-desktop.css`)

- `.ws-nav-item`: `overflow: hidden` → `overflow: visible` (+ komentar alasan agar tidak dikembalikan).
- `.ws-nav-text`: tambah `min-width: 0` agar label panjang tetap bisa menyusut dan terpotong ellipsis di dalam flex `button`, karena overflow kini visible.

Tidak ada perubahan pada markup `AdminDesktopShell.tsx` (hanya `admin-desktop.css` yang diubah untuk fix ini).

## Verifikasi

- Browser (Chrome owner, dev server `localhost:3000`): transisi `Showcase` → `Loader Animasi` → `Showcase`.
  - Saat animasi berjalan: `getComputedStyle(item).overflow === 'visible'` dan `pill.getBoundingClientRect()` berada di luar kotak item aktif (`outsideItem: true`), tidak terpotong.
  - Setelah selesai: pil kembali tepat mengisi tombol aktif (`pillTop === itemTop`, `transform: none`).
- `npx tsc --noEmit` → 0 error.
- `npx vitest run src/app/workspace/components/__tests__/ClientAdminLayout.test.tsx` → 4/4 PASS.

## File Tersentuh

- `src/app/workspace/desktop/admin-desktop.css`
- `src/lib/constants.ts` (`APP_VERSION` → `1.6.22`)
- `CHANGELOG.md`
- `docs/tracker/INDEX_TRACKER.md`
- `docs/tracker/logs/bugfix_sidebar_pill_animation_clip_2026_12_21.md`
