# Audit & Perbaikan Total Live Web Demo Halaman Utama (v1.6.10, 2026-12-18)

## Ringkasan
Menjalankan audit baris demi baris terhadap seluruh jalur **Live Web Demo** di halaman utama (`/`), mereproduksi bug lama *"klik pertama berkedip lalu hilang, harus klik ulang"* secara langsung di Chromium cold browser, serta memperbaiki seluruh 13 temuan (1 🔴 Fatal, 8 🟠 Penting, 3 🟡 Rapikan, 1 ⚪ Saran) beserta percepatan klik & performa WebGL.

## Akar Masalah "Berkedip Lalu Hilang" yang Terbukti di Cold Browser
1. **Dev lokal (`npm run dev`):** Klik pertama ke route `/preview/*` yang belum terkompilasi (terbukti langsung di Chromium pada `/preview/os-desktop` dan `/preview/leafthrough`) memicu kompilasi on-demand webpack → HMR mengirim full reload `MAIN -> /` ~1,4 detik setelah Live Web terbuka. Diperbaiki via warmup otomatis paralel di `scripts/core/dev.js`.
2. **GPU stall ~1,1–1,9 detik pada klik pertama:** `BoxGeometry(1,1,1,40,40,1)` merender `141.120` segitiga/frame (padahal lengkungan `bow` hanya di sumbu Y) dan `pick()` merender FBO `1024px` + hingga 9× `readRenderTargetPixels` terpisah.
3. **Produksi `makeitbetter.my.id` masih v1.4.4:** Perbaikan v1.4.5+ ("hanya tombol ✕ yang menutup") belum pernah di-deploy ke produksi (deploy tetap menunggu perintah owner).

## Daftar File Dimodifikasi
1. `src/components/landing/magazine/magazineConfig.ts` — `PAGE_SEGMENTS` `40→24`, `DEFAULT_VIEW.speed` `9→10` (`0,30 dtk`), `TAP_MS` `600→900`, `PICK_MAX` `1024→256`.
2. `src/components/landing/magazine/magazineAtlas.ts` — Hapus cache permanen `null` saat `onerror`, bersihkan `imagePending` setelah selesai, dan lewati readback sinkron `ctx.getImageData` untuk aset same-origin.
3. `src/components/landing/magazine/MagazineScene.ts` — `widthSegments = 1` (`141.120 → 4.116` segitiga/frame, **−97%**), 1× `readRenderTargetPixels` blok `3×3`, pause rAF + video otomatis via `setInView()`/`liveActive`/`document.hidden`, guard `videoKey` anti double `setupVideos()`, precompute `slotVideoMap` + diff `videoLayerSlot`, defer `renderer.setSize()` saat live, handler `webglcontextlost`/`webglcontextrestored`, serta `try/catch` pointer capture + guard multi-touch.
4. `src/components/templates/PreviewDeviceFrame.tsx` — Tambah prop `compact` (ikon ringkas dengan `aria-label` terjaga) + class `.mag-live-ctrl` untuk focus ring kontras tinggi.
5. `src/components/landing/MagazineShowcase.tsx` — Pisahkan `role="img"` (kanvas) dari `role="dialog" aria-modal="true"`, pindah `.mag-live-loading` ke dalam viewport iframe (`spinOffsetPx: 0`), samakan frame 16:10 dengan kompensasi border 3 px & header responsif (`641–959 px` judul utuh + tombol `✕` aman; tinggi tombol `Pesan` seragam `32/28 px`), tambah `IntersectionObserver`, cek stylesheet pada `isIframeDocumentPainted()`, masukkan `leafthrough` ke `DEFERRED_READY_TEMPLATES` + `try/catch` `contentDocument`, deteksi `#hidden-youtube-player`, perbaiki `FallbackGrid` (`16:10`, scroll, caption, `srcOf`), dan skip `updateConfig` ganda di mount.
6. `src/components/landing/landing.css` — Ganti `100svh → 100dvh`, tambah `visibility: hidden` untuk navbar/hero saat live aktif, tambah `.mag-live-ctrl:focus-visible` (`#cdf22b`), serta hapus ~360 baris dead CSS modal lama + syntax invalid `transition-property` di baris 1036.
7. `src/contexts/MusicPlayerContext.tsx` — Tempel elemen `<audio>` lokal secara tersembunyi di DOM (`aria-hidden="true"`, `display: none`) dan hapus saat unmount agar `pauseIframeMedia()` langsung menjeda musik saat demo ditutup (`✕`).
8. `src/app/page.tsx` — Batasi preload poster hero prioritas tinggi maksimal 4 slot (`MAX_PRELOADED_POSTERS = 4`) untuk kesiapan 20+ template.
9. `scripts/core/dev.js` — Tambah dev-only background warmup paralel untuk `/` + `/preview/*` setelah server siap (bisa dimatikan via `DEV_WARMUP=0`).
10. `src/components/landing/__tests__/magazine-orderable.test.tsx` & `magazine-showcase.test.tsx` — Tambah 6 tes regresi baru (no double `updateConfig`, separasi `role="img"`/`role="dialog"` + posisi spinner, `LeafThrough` deferred loading, jeda `<audio>` + `#hidden-youtube-player`, header tablet `650×800` & tinggi tombol `Pesan` mobile `32px`, serta non-cache `null` di `magazineAtlas`).
11. `src/lib/constants.ts` & `CHANGELOG.md` — Bump `APP_VERSION` `1.6.9 → 1.6.10`.

## Verifikasi Cold Browser (Build Produksi `next start` + Dev `dev.js`)
| Skenario Cold Browser | Sebelum | Sesudah |
|---|---|---|
| `desktop1280` klik → live | `1.962 ms` | **`695 ms`** (`demoReady: 702 ms`, **−65%**) |
| `tablet768` klik → live / lebar judul | `1.268 ms` / `11 px` | **`350 ms` (−72%) / `81 px`** (utuh) |
| `tablet650` klik → live / lebar judul | `1.060 ms` / `0 px` | **`357 ms` (−66%) / `81 px`** (utuh) |
| `mobile390` (4 Mbps + 4× CPU) klik → live / `pesanH` | `936 ms` / `23 px` | **`599 ms` (−36%) / `32 px === closeH`** |
| `desktop1440` (4 Mbps + 4× CPU) | `stillOpen: true` | **`dtLive: 1.343 ms`, `dtReady: 1.488 ms`, 0 reload, 0 error** |
| Panic double-click + scroll bawah-atas + Esc + backdrop | — | **`stillOpen: true`, `transitions: 1`, `afterScrollOpen: true`, 0 error** |
| Dev lokal `dev.js` setelah warmup (`os-desktop` & `leafthrough`) | reload `MAIN -> /` | **0 reload (`transitions: 1`, `hasLive: true`)** |
| Inspeksi visual screenshot (`1280×800`, `650×800`, `390×844`) | — | **Bersih, `headerOverflowPx: 0`, `docOverflowX: 0`, `spinOffsetPx: 0`** |

## Gate Otomatis (v1.6.10)
- `npx tsc --noEmit -p tsconfig.json`: **0 error**
- `npx eslint src`: **0 error**
- `npx vitest run`: **227/227 file, 1.800/1.800 tes PASS**

---

# Audit Video `bug_visual.mp4` & Perbaikan Lanjutan v1.6.11 (2026-12-18)

## Ringkasan Akar Masalah di `bug_visual.mp4` (`23,5 dtk`, `1920×908`)
1. **Kedip & Hilang + `Compiling / ...` (`0,0→1,5 dtk` & `9,5 dtk`):** Route `/preview/*` yang terlanjur dieviksi oleh default Next.js `onDemandEntries` (`maxInactiveAge: 60s`, `pagesBufferLength: 5`) plus lazy client chunk `DesktopEnvironmentClient` terkompilasi ulang on-demand di `next dev` → mengubah webpack runtime hash → HMR mengirim full `window.location.reload()` ke tab `/` induk saat Live Web baru dibuka.
2. **Klik di Lembaran Tengah / Saat Bergerak Sering Meleset (`10,8–11,2 dtk` & `16 dtk`):** `pick()` lama memanggil `renderer.render(pickTarget)` + `readRenderTargetPixels()` (memicu GPU stall `ReadPixels`), gagal pada tepi lembaran tipis tengah koridor akibat toleransi tanpa skala perspektif kedalaman (`edgeHalfTol`), serta hanya mengecek posisi saat `pointerup` setelah animasi meluncur.
3. **Spinner Tertunda hingga `800 ms` + `iframe.onLoad` (`12–14 dtk`):** Polling `[data-preview-loading]` untuk template deferred baru dimulai di event `onLoad` iframe dan sempat melewati frame sebelum DOM iframe selesai ter-paint.

## Daftar File Dimodifikasi / Dibuat (v1.6.11)
1. `next.config.mjs` — Tambah `onDemandEntries: { maxInactiveAge: 60 * 60 * 1000, pagesBufferLength: 24 }` agar rute `/preview/*` hasil warmup tidak dieviksi selama sesi `next dev`.
2. `scripts/core/dev.js` — Tambah log mulai/selesai warmup rute (`/`, `/preview/os-desktop`, `/preview/infinite-canvas`, `/preview/spatial-gallery`, `/preview/leafthrough`).
3. `src/components/landing/magazine/magazinePick.ts` **(BARU)** — Analytic 3D ray-sheet picker `pickCorridorPage()` yang menginvers `PAGE_VERTEX` 1:1 (tanpa GPU FBO render, tanpa `gl.readPixels()` stall), termasuk Pass 2 fallback tepi lembaran tipis tengah dengan toleransi berskala perspektif `tEdge / camDist` & tie-breaker jarak terdekat (`edgeDist`).
4. `src/components/landing/magazine/MagazineScene.ts` — Beralih ke `pickCorridorPage()`, menangkap `downHit` pada `pointerdown` sebelum easing menggeser target, serta menghapus `pickMaterial`, `pickTarget`, `pickNeighBuffer`, dan komentar duplikat di `step()`.
5. `src/components/landing/magazine/magazineShaders.ts` & `src/components/landing/magazine/magazineConfig.ts` — Naikkan `DRAG_THRESHOLD` `6→10` (`< TAP_SLOP = 14`), serta hapus konstanta FBO pick usang (`PICK_FRAGMENT`, `PICK_MAX`).
6. `src/components/landing/MagazineShowcase.tsx` — Satukan polling kesiapan & deteksi `[data-preview-loading]` langsung di dalam `useEffect` (`100ms`) tanpa menunggu `iframe.onLoad`.
7. `src/components/landing/magazine/__tests__/magazinePick.test.ts` **(BARU)** — 6 unit test regresi (round-trip GLSL `PAGE_VERTEX`, tangkap tepi tipis tengah `0 px` & `10 CSS px` di `1920×604`, tolak celah `45 CSS px`, tie-breaker jarak terdekat, serta `focusProgress` + `liveActive`).
8. `src/lib/constants.ts` & `CHANGELOG.md` — Bump `APP_VERSION` `1.6.10 → 1.6.11`.

## Verifikasi Cold Browser Akhir (`1920×908`, `npx next start -p 3102`)
- **Uji Sliver Tengah `(0.50, 0.50)`:** Terbuka di percobaan tepat di atas lembaran tengah (`/preview/infinite-canvas`, `dtLive: 410 ms`, `dtReady: 416 ms`), tetap terbuka saat ditekan `Escape` & klik backdrop (`transitions: 1`, `stillOpen: true`), tutup bersih via tombol `✕`, `reloadsAfterLoad: 0`, `gpuStallCount: 0`, `errors: []`.
- **Uji Ke-4 Template dalam Satu Sesi Cold Browser:**
  - `/preview/spatial-gallery` (`fx=0.22`): `dtLive: 352 ms`, `dtReady: 4.182 ms` (SwiftShader software WebGL), `stayedOpen: true`, `closedCleanly: true`
  - `/preview/infinite-canvas` (`fx=0.28`): `dtLive: 357 ms`, `dtReady: 370 ms`, `stayedOpen: true`, `closedCleanly: true`
  - `/preview/os-desktop` (`fx=0.34`): `dtLive: 902 ms`, `dtReady: 921 ms`, `stayedOpen: true`, `closedCleanly: true`
  - `/preview/leafthrough` (`fx=0.40`): `dtLive: 2.246 ms`, `dtReady: 2.572 ms`, `stayedOpen: true`, `closedCleanly: true`
  - **Total reload / GPU `ReadPixels` stall / console error:** **`0` / `0` / `0`**.

## Gate Otomatis Final (v1.6.11)
- `npx tsc --noEmit -p tsconfig.json`: **0 error**
- `npx eslint src`: **0 error**
- `npx vitest run`: **228/228 file, 1.806/1.806 tes PASS**
- `npx next build --webpack`: **78/78 halaman statis sukses**
