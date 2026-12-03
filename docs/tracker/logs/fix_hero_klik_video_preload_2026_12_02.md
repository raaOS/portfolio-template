# Hero: Klik 1× Stabil, Video Hero Khusus Tumpukan, & Demo Siap Lebih Cepat (v1.3.101, 2026-12-02)

## Laporan Owner

1. Klik pada tumpukan gambar di halaman utama butuh 2–3× percobaan (klik pertama memunculkan kartu keluar dari tumpukan lalu kembali lagi ke tumpukan).
2. Video Hero / posternya jangan tampil atau terbawa saat live demo diklik hingga ditutup karena memicu glitch visual latar belakang.
3. Live demo diusahakan sudah siap tanpa menunggu loading lama tertutup Video Hero.
4. Audit bug visual, respon lama, dan aset yang menumpuk di halaman utama.

## Akar Masalah Terverifikasi

1. **Klik kembali ke tumpukan:** `mag-backdrop` masih mengecek `liveReady` padahal v1.3.100 menahan tampilan di balik poster sampai `demoReady` (`spatial-gallery` bisa 1,2–12 dtk setelah `onLoad`). Klik lanjutan di area luar frame langsung menutup demo kembali ke tumpukan. Selain itu `MagazineScene.onPointerDown` langsung menyalakan `drag.active = true`, sehingga getaran halus saat klik bisa menggeser/snap koridor atau menggugurkan tap.
2. **Video Hero terbawa & glitch visual:** `data-live-poster` di dalam `mag-frame` merender `srcOf(img)` (`heroPosters` dari Video Hero, di HP bahkan 2 lapis blur + contain) menutupi iframe selama memuat, dan `onTap` belum membersihkan tumpukan sebelum transisi selesai.
3. **Respon lama & aset menumpuk:** iframe `/preview/*` baru dibuat saat klik (`onFocusStart`), `SpatialGalleryRenderer` menunda `<SpatialCanvas>` hingga `requestIdleCallback` 20 detik / `onPointerEnter` (tidak pernah terpicu di preload `1×1`), `HelloIntro` memutar animasi Lottie layar hitam 3–4 dtk di dalam iframe demo, dan `MagazineScene.setupVideos()` membuat 20 mesh/shader video terpisah untuk 3 video saja dengan `preload="auto"`.
4. **Bug CSS/DOM header:** `globals.css` (`min-height: 44px; min-width: 44px`) membuat tombol header `38 px` meluber, `isTightTop` menimpa kontrol kanan atas demo, dan `iframe` memakai `background: '#fff'` di wadah `#0d0d12`.
5. **Temuan tambahan dari uji klik nyata Playwright (`probe-click.mjs`):** `this.pick()` (`PICK_MAX = 2048`) + `onPreloadHint` yang berjalan sinkron di `onPointerDown` menahan main thread **1.090–1.316 ms** di antara `pointerdown` (`t = 3996 / 6134 / 8074`) dan `pointerup` (`t = 5312 / 7253 / 9164`). Akibatnya `performance.now() - this.tap.at` selalu melewati `TAP_MS = 600` dan `onTap` ditolak diam-diam! Selain itu, `HelloIntro` sempat ter-SSR selama hidrasi iframe sebelum `useIsEmbedded()` aktif.

## Perubahan

| File | Perubahan |
|---|---|
| `src/components/landing/magazine/magazineConfig.ts` | Tambah `DRAG_THRESHOLD = 6`, naikkan `DEFAULT_VIEW.speed` `8 → 9` (~0,43 dtk), turunkan `PICK_MAX` `2048 → 1024` (4× lebih ringan), dan set `VIDEO_LAYERS = 4`. |
| `src/components/landing/magazine/MagazineScene.ts` | Pindahkan `this.pick()` dari `onPointerDown` ke `onPointerUp` (hanya saat bukan drag), pakai `event.timeStamp` untuk `tap.at` agar stall GPU/JS tak membatalkan tap, drag baru aktif setelah pointer bergerak `>= DRAG_THRESHOLD` (`6 px`) dan snap hanya jika benar-benar drag; tambah `getFrontIndex()`; batasi mesh video aktif ke `min(VIDEO_LAYERS, videoSlots)` dan set `preload = 'metadata'`. |
| `src/components/landing/MagazineShowcase.tsx` | `mag-backdrop` kini menunggu `demoReady` (tombol `✕` selalu menutup seketika); hapus total `data-live-poster` dari overlay live (hanya pil status bersih yang di-unmount saat `demoReady`); tambah `<link rel="prefetch">` dokumen + pre-warm 1 iframe terdepan setelah 1 dtk + pertahankan kesiapan jika URL yang sama sudah di-preload; perbaiki `minHeight/minWidth: 0` tombol header, `isTightTop` menempel di tepi atas tanpa menutupi iframe, serta `background: '#0d0d12'`. |
| `src/hooks/useIsEmbedded.ts` | Hook SSR-safe (`useSyncExternalStore`) untuk mendeteksi mode embed iframe (`window.self !== window.top`). |
| `src/components/shared/HelloIntro.tsx` | Lewati layar hitam intro `HELLO` saat berjalan di dalam iframe (`useIsEmbedded`). |
| `src/app/layout.tsx` & `src/app/globals.css` | Set `html[data-embedded='true']` di inline `<head>` script dan sembunyikan `[data-testid='hello-intro']` lewat CSS sebelum hidrasi iframe agar nol kedipan hitam. |
| `src/components/templates/spatial-gallery/SpatialGalleryRenderer.tsx` | Pasang `<div data-preview-loading hidden />` langsung sejak SSR (`!sceneReady`) agar loading tidak dilepas dini saat chunk `SpatialScene` masih diunduh di cold browser; mount `<SpatialCanvas>` seketika saat berjalan di dalam iframe (`useIsEmbedded`) tanpa menunggu timeout idle 20 dtk; tambah `onPointerDown` trigger untuk mode standalone. |
| `src/components/landing/__tests__/magazine-showcase.test.tsx` | Tambah 3 test regresi (`DRAG_THRESHOLD < TAP_SLOP`, batas `VIDEO_LAYERS`, bypass `HelloIntro` saat embedded). |
| `src/lib/constants.ts` & `CHANGELOG.md` | Naikkan `APP_VERSION` `1.3.100 → 1.3.101` dan catat rilis `[1.3.101]`. |

## Verifikasi

- `npx tsc --noEmit`: **0 error**.
- `npx eslint` pada seluruh 9 file TS/TSX yang diubah: **0 error, 0 warning**.
- `npx vitest run` (4 file terkait: `constants.test.ts`, `HomepageLoaderGate.test.tsx`, `magazine-showcase.test.tsx`, `InfiniteCanvasRenderer.test.tsx`): **4 file / 48 test PASS**.
- **Playwright WebGL (`http://localhost:3000`, Chromium SwiftShader):**
  - `1440×900`, `1280×640`, dan `390×844`: 1× klik langsung membuka overlay (`OPENED: true`), `videosPaused: true` sejak `t = 50 ms`, `livePoster: 0`, header `38 px` (`1440×900`) / `48 px` (`390×844`) tanpa meluber (`orderLink` 23 px, `closeBtn` 28/32 px), 0 console error, 0 page error, tutup `✕` & buka ulang 1× klik (`900 ms`) langsung terbuka, `Escape` memulihkan video.
  - Uji 3 posisi tumpukan berbeda (`/preview/spatial-gallery`, `/preview/infinite-canvas`, `/preview/os-desktop`): ketiganya terbuka dalam 1× klik (`opacity: "1"`, `loading: null`, `stillOpen: true` selama 1,5 dtk, `closedByBackdrop: true`).
  - Uji **cold browser** (konteks bersih tanpa cache, klik 300 ms setelah kanvas mount sebelum idle warm + klik panik ke-2 di backdrop saat loading): `afterPanicClickLive: true` (tidak kembali ke tumpukan), `liveTransitions: 1×`, `navOverlaps: 0`, `canvasVisibleWhileLive: 0`, `prematureReadyWhileSpatialLoading: 0`, `helloVisibleFrames: 0`. (Simulasi Slow 4G di `next dev` timeout pada unduhan bundel dev tak-terminifikasi >20 dtk.)
  - Belum di-deploy ke Cloudflare Workers produksi.
