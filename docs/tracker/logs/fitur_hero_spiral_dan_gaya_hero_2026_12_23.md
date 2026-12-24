# Fitur: Gaya Hero Homepage Spiral Museum Ramp + Hapus Hero Copy (v1.6.25)

- **Tanggal:** 2026-12-23
- **Status:** Selesai, terverifikasi lokal, & **sudah deploy (2026-12-23)** — `tsc --noEmit` 0 error, `eslint` file tersentuh 0 error/0 warning, `vitest run` **245/245 file / 1928/1928 test PASS**. Fix hydration mismatch `StorefrontScrollProgress` reduced-motion terverifikasi browser (homepage `/` 0 console/page error). Deploy Worker `portfolio-os-template` version `7765ed16-8a4b-4918-b488-eb571cc7a3b5`; `/api/health` produksi (`makeitbetter.my.id` & `workers.dev`) membalas `version: 1.6.25`, database connected; homepage `/` 200 (stack, `h1.sr-only` dipertahankan), `/api/admin/hero-style` tanpa auth 401.
- **Ruang lingkup:** Homepage storefront owner + panel admin owner Video Hero + API owner-only. Tidak mengubah data/panel klien.

## Permintaan Owner

> "ya sudah lakukan dan untuk bagian ini hapus aja @pasted-image-1.png"

Konteks: lanjutan v1.6.24, buat gaya hero **Spiral Museum Ramp** (variasi 8 Depth Scroll) sebagai alternatif tumpukan demo, dengan pilihan gaya di CRUD owner (`stack` | `spiral`), kartu bisa diklik membuka live web preview; sekaligus hapus blok hero copy lama (judul "Portofolio interaktif sekali bayar — milikmu selamanya.", subjudul, tombol "Pesan — Rp 199.000 →").

> **Revisi visual (feedback owner):** implementasi awal (silinder datar + 5 kartu kecil) ditolak — *"hasilnya jelek tidak sama sama sekali, aku mau versi yg ada dinding, lantai dan langit-langit yg membentuk lorong seperti versi 8 ... #room=1"*. `SpiralHero` dirombak menjadi port langsung lorong variasi 8 (`public/depth-scroll/js/spiral.js`, `scene.js`, `corridor.js`, `demo.js`) dengan WebGLRenderer CPU-geometry (`MeshBasicMaterial` + vertex color), tanpa WebGPU/TSL.

## Keputusan Implementasi

- **Setting di D1 owner:** `platform_settings` key `hero_style` (JSON string `'stack'` / `'spiral'`), dibaca via `getHeroStyle()` dan selalu fallback `stack` untuk nilai invalid atau error D1.
- **API owner-only:** `GET/PUT /api/admin/hero-style` — `requireOwnerMode()` (404 di situs klien) sebelum auth, `validateAdminRequest`, CSRF, validasi enum Zod, dan `revalidatePath('/')` setelah simpan. `PUT` hanya menulis saat nilai valid.
- **UI di app yang sudah ada:** pilihan ditempatkan di panel **Video Hero** (`/workspace/hero-videos`, app `ownerOnly` di registry) sebagai section "Gaya Hero Homepage", bukan app/menu baru.
- **Spiral = komponen terpisah:** `SpiralHero` berbagi `TEMPLATES_DATA` (5 template); homepage memilih `SpiralHero` atau `MagazineShowcase` berdasarkan prop `heroStyle`. `three` diimpor dinamis di dalam `useEffect` hanya bila mode spiral memungkinkan (tidak menambah beban di mode stack).
- **Geometri lorong (variasi 8 `#room=1`):** 4 strip melengkung (dinding kiri/kanan, lantai, langit-langit) dengan shading tepi `GALLERY` + fade jauh, serta panel gambar portrait 3:4 di kedua dinding (indeks template berselang-seling kiri/kanan, siklus 5 template, `size=20` agar setara demo). Kamera off-axis `aim()` (origin 50%, 63%) menikung mengikuti pointer (`bend = -x*steer`, `curve`, `rise`), pointer memakai spring kritikal-damped (`STIFFNESS=5.4`) + intro sweep 2.4s `power3.out` dari kiri. Tekstur gambar di-crop cover dan memudar ke hitam di kejauhan.
- **Fallback & aksesibilitas:** `prefers-reduced-motion`, `saveData`, layar ≤820px atau tinggi ≤480px, atau WebGL gagal/context-lost → `TemplateFallbackGrid` (grid kartu statis). Tombol kartu adalah `<button>` asli per template yang mengikuti instance gambar terbesar yang terlihat; area klik dibentuk `clip-path: polygon(...)` dari proyeksi bidang gambar melengkung (bukan kotak pembatas) agar klik tidak tertukar saat gambar miring/menikung; fokus keyboard memakai ring inset di area gambar. Live overlay memakai satu iframe, fokus pindah ke dialog, `body.mag-live-active` dikelola dengan pembersihan.
- **Hero copy dihapus:** blok `.wave-hero-copy` dihapus dari `LandingPage` beserta CSS `.wave-hero-copy*`, aturan `mag-live-active`, dan breakpoint terkait. `h1.sr-only` dipertahankan untuk a11y/SEO. Navigasi & CTA lain tetap.
- **Tidak mengubah template lain / aturan order:** `depth-scroll` tetap `orderable: false`; tombol "Pesan" di overlay live hanya tampil bila `orderable !== false`.

## File yang Ditambahkan

- `src/components/landing/spiralCorridorScene.ts` — scene WebGL lorong Spiral Museum Ramp (4 permukaan ruang melengkung + vertex color, pool mesh gambar 3:4 dengan tekstur cover/fade, kamera off-axis `aim()`, spring pointer + intro, poligon tombol kartu, resize/visibility/context-lost/dispose).
- `src/components/landing/SpiralHero.tsx` — pembungkus React: memuat `spiralCorridorScene` dinamis, tombol kartu `<button>` (shape + label), hint, fallback grid, dan live overlay (satu iframe, panel info, `PreviewDeviceSwitcher`, tombol Pesan/Tab Baru/Tutup) + cleanup.
- `src/components/landing/TemplateFallbackGrid.tsx` — grid kartu statis bersama (fallback stack & spiral); `onSelect` opsional untuk membuka overlay live.
- `src/lib/services/heroStyleService.ts` — baca/tulis `hero_style` (`'stack' | 'spiral'`, default `'stack'`, fallback aman).
- `src/app/api/admin/hero-style/route.ts` — GET/PUT owner-only + auth + CSRF + validasi + revalidate.
- `src/lib/services/heroStyleService.test.ts`, `src/app/api/admin/hero-style/route.test.ts`, `src/components/landing/__tests__/spiral-hero.test.tsx`, `src/app/workspace/desktop/panels/__tests__/HeroVideosPanel.test.tsx`, `src/components/storefront/__tests__/StorefrontMotion.test.tsx` — test unit/route/komponen (termasuk regresi reduced-motion `StorefrontScrollProgress`).
- `docs/tracker/logs/fitur_hero_spiral_dan_gaya_hero_2026_12_23.md` — log ini.

## File yang Diubah

- `src/app/page.tsx` — `getHeroStyle()` masuk `Promise.all` dan prop `heroStyle` ke `LandingPage`.
- `src/components/landing/LandingPage.tsx` — prop `heroStyle?: HeroStyle` (default `'stack'`), hapus blok hero copy + import `ArrowRight`, tambah `h1.sr-only`, pilih `SpiralHero`/`MagazineShowcase`.
- `src/components/landing/MagazineShowcase.tsx` — memakai `TemplateFallbackGrid` (import `type MagazineImage` tak terpakai dibersihkan).
- `src/components/landing/landing.css` — hapus `.wave-hero-copy*`, tambah `.spiral-hero-stage/canvas/card-layer/card-btn/card-shape/card-label/hint`, `body.mag-live-active .spiral-card-layer/.spiral-hero-hint`; tombol kartu memakai shape ber-`clip-path` + fokus ring inset.
- `src/components/storefront/StorefrontMotion.tsx` — `StorefrontScrollProgress` selalu merender elemen `.sf-scroll-progress` (hapus conditional `useReducedMotion()` → `return null`) agar SSR & client identik saat reduced-motion.
- `src/app/globals.css` — tambah `@media (prefers-reduced-motion: reduce) { .sf-scroll-progress { display: none !important; } }` sebagai pengganti sembunyi lewat React.
- `src/app/workspace/desktop/panels/HeroVideosPanel.tsx` — state + `fetchHeroStyle` (GET) + `saveHeroStyle` (PUT + `getWritableCsrfToken(null)` + `credentials: 'include'`), section UI "Gaya Hero Homepage", notice/error aman.
- `src/components/landing/__tests__/landing-a11y.test.tsx` — disesuaikan (h1 sr-only, mock `SpiralHero`, test prop `heroStyle`, verifikasi blok hero copy hilang).
- `src/lib/constants.ts` — `APP_VERSION` `1.6.24` → `1.6.25`.
- `CHANGELOG.md` — entri `[1.6.25]`.
- `docs/tracker/INDEX_TRACKER.md` — entri log ini.

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- `npx eslint` pada file tersentuh — 0 error / 0 warning.
- `npx vitest run` — **245/245 file, 1928/1928 test PASS** (termasuk `heroStyleService`, route `hero-style`, `spiral-hero`, `landing-a11y`, `magazine-showcase`, `magazine-orderable`, `HeroVideosPanel`, `StorefrontMotion`, `constants`).
- Playwright (Chromium headless 1440×900, WebGL swiftshader) + dev server lokal:
  - Panel `/workspace` → **Video Hero**: radio awal `stack`; pilih `spiral` + "Simpan gaya hero" → status "Gaya hero disimpan: Spiral Museum Ramp."; reload panel menampilkan `spiral` terpilih.
  - Homepage mode `spiral`: kanvas WebGL ada, lorong putih melengkung (dinding kiri/kanan, lantai, langit-langit) dengan foto besar di kedua dinding + lubang gelap di tengah, mirip referensi variasi 8 `#room=1` (dibandingkan dengan screenshot `ref-index8-center.png` / `ref-index8-left.png`).
  - Pointer digerakkan ke kiri/kanan/atas/bawah → kamera menikung dan naik/turun (screenshot koridor berubah); 5 tombol kartu terlihat & terproyeksi, `h1.sr-only` ada, `.wave-hero-copy` = 0.
  - Klik masing-masing dari 5 kartu (OS Desktop, Infinite Canvas, Spatial Gallery, LeafThrough, Depth Scroll) → dialog & iframe `/preview/<template>` sesuai kartu (bukan tertukar), `body.mag-live-active`, satu iframe, tombol "Pesan" ke `/checkout?template=...`; "Tutup demo live" menutup overlay, melepas iframe, dan menghapus class body. Klik area dinding kosong tidak membuka overlay. Hover kartu menampilkan label (`opacity: 1`); fokus keyboard + Enter membuka demo yang sama.
  - `prefers-reduced-motion: reduce` → kanvas 0, 5 tombol kartu fallback; klik kartu membuka overlay live yang sama.
  - Mobile 390×844 → tampilan fallback (kanvas 0).
  - Restore `stack` lewat API → homepage kembali `MagazineShowcase` (`spiral-hero-stage` = 0), tersimpan `{"success":true,"style":"stack"}`.
  - Mode normal: 0 console/page error.
- **Temuan lama fixed (v1.6.25):** dengan `reducedMotion: 'reduce'`, hydration mismatch dari `StorefrontScrollProgress` (`src/components/storefront/StorefrontMotion.tsx`, `useReducedMotion()` client `true` vs SSR `null` → `return null` berbeda dari markup server) sudah diperbaiki dengan merender elemen selalu + menyembunyikan lewat CSS `.sf-scroll-progress` di `globals.css`. Verifikasi Playwright homepage `/` mode reduce: 0 console/page error, 1 elemen `.sf-scroll-progress` dengan `display: none`. Catatan terpisah: halaman `/fitur`, `/harga`, `/cara-pesan` mode reduce masih menampilkan hydration mismatch dari komponen `Reveal`/`RevealItem` (`initial` berbeda SSR vs client karena `useReducedMotion()`), di luar cakupan perbaikan `StorefrontScrollProgress` ini.
