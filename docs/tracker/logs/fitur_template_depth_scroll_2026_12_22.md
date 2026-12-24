# Fitur: Template Baru Depth Scroll Effects — 12 Variasi Demo (Frontend Dulu, v1.6.24)

- **Tanggal:** 2026-12-22
- **Status:** Selesai & terverifikasi lokal — `tsc --noEmit` 0 error, `eslint` file tersentuh 0 error, `vitest` **240/240 file / 1900/1900 test PASS**. **Belum commit, belum deploy.**
- **Ruang lingkup:** Frontend saja (demo statis + renderer + pendaftaran template + storefront). Integrasi CRUD/backend dan app admin khusus Depth Scroll menyusul.

## Permintaan Owner

> "tambah tamplate baru ini contoh yg harus kamu copy seluruhnya jangan ada perbedaan fokus frontend aja dulu masalah backend crudnya nanti aja, total ada 12 variasi dalan 1 halaman copy semua ini link webnya https://tympanus.net/Demos/DepthScrollEffects/ dan ini githubnya https://github.com/codrops/DepthScrollEffects"

## Keputusan Implementasi

- **Salinan utuh, bukan reimplementasi:** Demo sumber (MIT) di-clone lalu seluruh berkasnya disalin ke `public/depth-scroll/` tanpa mengubah satu baris pun kode demo. Struktur relatif `index.html`, `index2.html`–`index12.html`, `css/`, `js/`, `img/`, `fonts/`, `LICENSE`, `og-image.jpg` dipertahankan; semua aset memakai path relatif sehingga berjalan di origin yang sama.
- **Satu renderer iframe:** `DepthScrollRenderer` merender iframe full-viewport ke `/depth-scroll/index.html`. Navigasi 12 variasi sudah built-in di header demo (tautan `.html` relatif di dalam iframe), jadi 12 variasi dapat diakses dari satu halaman. Tidak perlu loader legacy khusus; `resolveLoaderConfigForTemplate` memperlakukan `depth-scroll` seperti `leafthrough` (default nonaktif, tidak mewarisi loader root legacy).
- **Belum dijual:** Registry (`orderable: false`), `TEMPLATES_DATA` (`orderable: false`, tombol "Pesan" disembunyikan), dan tidak dimasukkan ke opsi simulasi harga `/harga`. Aktivasi tetap bisa lewat owner/Workspace.
- **Tidak mengubah logika template lain:** Pipeline data, D1, R2, dan komponen template eksisting tidak disentuh.

## File yang Ditambahkan

- `public/depth-scroll/` — salinan lengkap demo (12 halaman HTML, `css/`, `js/`, `img/`, `fonts/`, `LICENSE`, `README.md`, `og-image.jpg`; total ±6,5 MB).
- `src/components/templates/depth-scroll/DepthScrollRenderer.tsx` — iframe full-viewport `src="/depth-scroll/index.html"`, latar hitam, `title` aksesibel.
- `public/landing/depth-scroll.webp` — tangkapan layar asli demo (1280×800 WebP q82) untuk katalog/hero storefront.
- `docs/tracker/logs/fitur_template_depth_scroll_2026_12_22.md` — log ini.

## File yang Diubah

- `src/lib/templates/registry.ts` — entri `depth-scroll` (`orderable: false`).
- `src/app/page.tsx` — cabang `activeTemplateKey === 'depth-scroll'` (tanpa `LayoutClient`/chrome OS; loader per-template opsional).
- `src/app/preview/[template]/page.tsx` — `PREVIEW_SLUGS` (+ `depth-scroll`), `generateStaticParams`, metadata judul, `titleMap`, dan `switch` case yang merender `DepthScrollRenderer` dalam `PreviewDeviceFrame`.
- `src/app/workspace/desktop/types.ts` — `TemplateScope` + `'depth-scroll'`.
- `src/app/workspace/desktop/templateScope.ts` — `TEMPLATE_NAMES['depth-scroll'] = 'Depth Scroll'`.
- `src/app/workspace/system/components/LoaderManagerForm.tsx` — label `SHORT_TEMPLATE_LABELS` + teks bantuan khusus Depth Scroll.
- `src/app/workspace/projects/components/ProjectCard.tsx` — label singkat `depth-scroll`.
- `src/app/workspace/desktop/panels/HeroVideosPanel.tsx` — label `SLOT_LABELS` untuk slot video hero `depth-scroll`.
- `src/lib/services/heroVideoService.ts` — `HERO_VIDEO_SLOTS` + `depth-scroll` agar slot video hero tersedia untuk template ini.
- `src/app/api/admin/site-template/route.ts` — enum `SwitchTemplateSchema` + `revalidatePath('/preview/depth-scroll')`.
- `src/lib/validations/project.ts` — enum `visibleTemplates` + `max(5)`.
- `src/lib/admin/siteRequestContext.ts` — `previewPaths` + `/preview/depth-scroll`.
- `src/lib/loaderConfig.ts` — `depth-scroll` tidak mewarisi konfigurasi loader root legacy.
- `src/app/sitemap.ts` — URL `/preview/depth-scroll`.
- `scripts/core/dev.js` — `DEV_WARMUP_PATHS` + `/preview/depth-scroll`.
- `src/components/landing/templates.ts` — item `depth-scroll` di `TEMPLATES_DATA` (`orderable: false`).
- `src/components/landing/LandingPage.tsx` — `priceLabel` tidak diberikan untuk template non-orderable.
- `src/components/landing/MagazineShowcase.tsx` — `depth-scroll` masuk `KEEP_ALIVE_EXCLUDED_TEMPLATES` (tidak diparkir agar tidak memicu konteks GPU ganda).
- `src/components/storefront/FiturShowcaseClient.tsx` — opsi `depth-scroll` di showcase fitur.
- `src/app/workspace/desktop/useActiveTemplate.test.ts` — `lockedTemplates` klien mencakup `depth-scroll`.
- `src/app/__tests__/sitemap.test.ts` — memverifikasi URL `/preview/depth-scroll`.
- `src/lib/constants.ts` — `APP_VERSION` `1.6.23` → `1.6.24`.
- `CHANGELOG.md` — entri `[1.6.24]`.
- `docs/tracker/INDEX_TRACKER.md` — entri log ini.

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- `npx eslint` pada seluruh file TS/TSX yang ditambah/diubah — 0 error (hanya warning file `scripts/core/dev.js` diabaikan konfigurasi ignore).
- `npx vitest run` — **240/240 file, 1900/1900 test PASS**.
- HTTP lokal (`localhost:3000`): `/depth-scroll/index.html`, `index2.html`, `index12.html`, `js/index.js`, `js/three.webgpu.min.js`, `css/base.css`, `img/1.webp`, `fonts/HostGrotesk-Latin.woff2`, `/preview/depth-scroll`, dan `/landing/depth-scroll.webp` seluruhnya 200 + header CSP terpasang.
- Playwright (Chromium headless, 1440×900):
  - `/preview/depth-scroll`: iframe `/depth-scroll/index.html` termuat, header demo berisi **12 tautan variasi**.
  - Seluruh 12 halaman (`index.html`, `index2.html`–`index12.html`) status 200, canvas WebGPU/WebGL ter-render (`canvas=true`), **0 console/page error**.
  - Klik tautan `index2.html` di header demo di dalam iframe berhasil berpindah ke `/depth-scroll/index2.html` dengan canvas aktif.
  - `/preview/depth-scroll?embed=1` (mode tablet/HP) tetap memuat satu iframe demo.
  - Homepage `/` memuat kartu Depth Scroll di katalog (teks "Depth Scroll" ada, 0 console error).
  - `/fitur`: tombol Depth Scroll dapat dipilih dan menampilkan deskripsi 12 variasi, 0 console error.
  - Tangkapan layar demo `1280×800` untuk `public/landing/depth-scroll.webp` diambil dari `/depth-scroll/index.html` (0 console error).

## Catatan untuk Agent Berikutnya

- **Backend/CRUD belum diintegrasikan:** belum ada app admin baru untuk Depth Scroll di `src/app/workspace/desktop/registry.ts`; dengan demikian saat `active_template_key='depth-scroll'`, Workspace hanya menampilkan app universal (tanpa app ber-`templateScope` khusus) dan konten demo masih statis 100% dari `public/depth-scroll/`.
- **Jangan ubah berkas di `public/depth-scroll/`** jika tujuan mempertahankan kesamaan dengan demo sumber; bila perlu integrasi data dinamis, lakukan lewat patch/wrapper terpisah dan catat di log baru.
- Status penjualan masih `orderable: false` di registry & `TEMPLATES_DATA`; ubah hanya setelah backend/CRUD dan keputusan owner siap, lalu perbarui harga/checkout/portal sesuai `docs/operations/template-purchase-flow.md`.
- **Lingkungan:** working tree sudah berisi banyak perubahan owner sebelumnya (termasuk v1.6.23); jangan reset/overwrite perubahan yang tidak terkait.
