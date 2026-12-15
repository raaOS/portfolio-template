# Performa HP: Gate Video Wallpaper, Pause saat Hidden, & DPR Three.js (v1.4.2)

> **Status:** ✅ Completed (`tsc` 0, `eslint` 0, vitest PASS) — **belum deploy**
> **Tanggal:** 10 Desember 2026
> **Versi Template:** `1.4.2`
> **Tipe:** Performance hardening, mobile/low-end device
> **Tidak menyentuh:** Protected Cores (AGENTS.md §3a), route API, D1/R2, pipeline deploy

---

## 1. Latar belakang

Owner mengejar FPS maksimal di HP dan PC tanpa membuang logic animasi, lalu menanyakan apakah `rust-anything` (porting ke Rust) berguna. Audit menjawab **tidak** untuk jalur render:

- `rust-anything analyze . --include "src/**"` (v5.3.0, read-only) memberi 219 unit, **25 ready / 105 caution / 0 blocked / 89 keep**. 10 kandidat teratas semuanya modul server/util (`api/*`, `lib/billing`, `middleware`) — **nol unit animasi/render**. `src/components/canvas/` sendiri divonis **keep, readiness 0**; `src/hooks/canvas/` dan `src/components/os/contexts/` juga keep.
- Penyebab lambat di HP adalah **decode video, compositing, paint, dan payload** — lapisan yang tidak bisa disentuh WASM/Rust.
- Audit repo menemukan dua celah nyata yang belum tertutup Sprint 85/86.

## 2. Perubahan

### A. Gate video wallpaper (`DesktopBackground.tsx` + `wallpaperPlayback.ts`)

- Policy lama hanya `saveData` / `2g` / `hardwareConcurrency <= 2`. HP modern 8-core lolos gate dan tetap men-decode video 4K di belakang seluruh animasi.
- Policy baru (`shouldPlayVideoWallpaper`, pure + unit-tested):
  - `saveData` → poster
  - `effectiveType` `2g`/`slow-2g` → poster
  - `hardwareConcurrency <= 2` → poster
  - `deviceMemory <= 4` → poster (baru)
  - viewport `<= 1023px` (HP & tablet portrait) → poster (baru)
- Gate dievaluasi di lazy `useState` (sebelum render pertama) dan di-subscribe ulang ke `connection.change` + `matchMedia('(max-width: 1023px)').change`, jadi rotasi HP / wifi→cellular langsung menyesuaikan tanpa reload.
- Poster side-car (`posterUrl` / `<base>.jpg`) tetap tampil; tidak ada elemen yang di-unmount (kontrak LCP Sprint 86 dipertahankan).

### B. Pause video saat tab hidden

- `visibilitychange` → `video.pause()` saat `document.hidden`; `play()` saat kembali. Play pertama juga di-skip kalau tab sudah hidden.
- Ini melengkapi `MediaVideo`/`MagazineScene`/`SmoothScroll` yang sudah punya handler serupa. Sebelumnya hanya `DesktopBackground` yang belum.

### C. DPR Three.js (`SpatialScene.tsx`)

- `<Canvas>` kini `dpr={[1, 1.5]}`. Tanpa prop, R3F memakai `devicePixelRatio` penuh; HP DPR 3 = **9× piksel** per frame. Sekarang maksimal **2,25×**.

### D. Audit rAF — tidak ada perubahan

7 berkas yang memakai `requestAnimationFrame` + pembacaan layout diperiksa satu per satu:
`LeafThroughSite`, `SpatialGalleryRenderer`, `compare`, `MasonryGrid`, `InfiniteCanvasView`, `MagazineScene`, `DeckRevealLoader`.
Semua `getBoundingClientRect`/`offset*` berada di event handler, mount, resize, atau transisi — **tidak ada di dalam loop per frame**. Pola yang sudah benar, tidak disentuh (termasuk P3 `InfiniteCanvasView`).

### E. Backdrop blur — sengaja tidak diubah

Komponen shell yang selalu tampil: Dock **0**, MenuBar **0**, DesktopEnvironment **0**, OSDock **0**, Window **2** (khusus window `project-*`). 73 pemakaian lain ada di modal/admin/template. Memotongnya tidak menaikkan FPS idle dan hanya menggeser desain — ditolak sesuai prinsip minimal.

## 3. File yang dimodifikasi

| File | Perubahan |
|---|---|
| `src/components/os/ui/wallpaperPlayback.ts` | **baru** — pure policy + `readWallpaperPlaybackEnv` |
| `src/components/os/ui/__tests__/wallpaperPlayback.test.ts` | **baru** — 8 test |
| `src/components/os/ui/DesktopBackground.tsx` | gate baru, subscribe matchMedia, pause saat hidden |
| `src/components/templates/spatial-gallery/SpatialScene.tsx` | `dpr={[1, 1.5]}` |
| `src/lib/constants.ts` | `APP_VERSION` 1.4.1 → **1.4.2** |
| `CHANGELOG.md` | entri 1.4.2 |
| `docs/tracker/INDEX_TRACKER.md` | entri log ini |

## 4. Verifikasi

- `npx vitest run` pada `DesktopBackground.test.tsx` + `wallpaperPlayback.test.ts` → **2 file / 17 test PASS**.
- `tsc --noEmit` → **0 error**.
- `eslint` pada 4 berkas berubah → **0 error**.
- `git status` bersih dari artefak tak sengaja (tidak ada `rust/`, tidak ada file generated).

## 5. Sisa / handoff

- **Rendisi 720p via `<source media>` belum dibuat**: butuh file 720p nyata di R2 dan penyesuaian upload pipeline (saat ini hanya satu MP4 per wallpaper). Gate poster sudah menutup biaya terbesar; rendisi adalah optimasi tambahan, bukan syarat.
- iPad/tablet landscape ≥1024 px masih memutar video (dianggap desktop-class). Bila owner ingin tablet ikut poster, ubah ambang `1023` → `1365` di `readWallpaperPlaybackEnv`.
- Angka FPS belum diukur di perangkat fisik; verifikasi di atas bersifat kode + test. Pengukuran DevTools 4×/6× CPU throttle disarankan sebelum deploy.
- Belum deploy; produksi tetap 1.4.1.
