# LeafThrough: Demo Library → Template Portofolio Berisi Data D1 (v1.3.105, 2026-12-05)

## Laporan Owner

Setelah demo LeafThrough tampil (v1.3.103) dan masuk koridor hero (v1.3.104), owner meminta demo itu berhenti menjadi pameran library dan mulai berperilaku seperti template portofolio sungguhan: halaman majalah harus berisi data situs (D1), bukan artwork majalah upstream. Template tetap **tidak dijual** (`orderable: false`, belum masuk `src/lib/templates/registry.ts`).

## Keputusan Arsitektur

| Pilihan | Alasan |
|---|---|
| **Gambar halaman dibuat runtime dari data D1** (bukan PNG statis per klien) | Klien tidak perlu menyiapkan artwork; isi flipbook otomatis mengikuti `/admin`. |
| **Rasterisasi di browser** dengan `html-to-image` → `<canvas>` | Engine LeafThrough menerima `pages[].src` berupa canvas/URL. React markup halaman bisa didesain dengan CSS, lalu dibekukan jadi gambar. |
| **1 `PortfolioPage` = 1 halaman cetak = 1 `.lt-sheet` = 1 canvas** | Awalnya tentang/pengalaman menumpuk dua halaman dalam satu entri sehingga meluber jadi dua lembar; jumlah canvas harus sama dengan jumlah lembar. |
| **Font sistem (Georgia + system-ui), `skipFonts: true`** | Snapshot tidak boleh bergantung pada webfont Next.js yang mungkin belum termuat saat rasterisasi. |
| **Kredit "LeafThrough (MIT)" kecil di halaman kontak** | Kewajiban lisensi engine; nama library tidak dipakai sebagai brand produk. |

## Susunan Halaman

`cover → tentang (2) → karya (2 per project, maks 3) → pengalaman (2) → kontak`.
Jumlah selalu genap: 12 halaman bila ada ≥3 project, 6 halaman bila tidak ada project.

- **Cover:** nama situs + motto + avatar.
- **Tentang:** kutipan motto + bio + kontak; halaman kedua daftar keahlian (maks 10) + soft skill.
- **Karya:** plat gambar + label klien/tahun; halaman cerita berisi judul, meta, deskripsi, catatan naratif, **rel spesifikasi (Peran · Linimasa · Perangkat)**, tag.
- **Pengalaman:** timeline maks 4 entri; halaman testimoni (kutipan klien terpanjang dari chat, bukan `content`) + angka karya/pengalaman/alat.
- **Kontak:** email/telepon/media sosial + catatan brief + kredit lisensi.

## Perubahan File

| File | Perubahan |
|---|---|
| `src/components/templates/leafthrough/pages.tsx` (baru) | `buildPortfolioPages(data)` + `buildPageAnchors(pages)`, ukuran `PAGE_WIDTH=1024` / `PAGE_HEIGHT=744`, semua markup `.lt-*`, pemilihan gambar diam project (cover → gambar galeri → poster video galeri → `gallery` → `comparison`), plat tipografis bila benar-benar tidak ada gambar. |
| `src/components/templates/leafthrough/useSheetCanvases.ts` (baru) | Menunggu `document.fonts.ready` + `img.decode()` (timeout 3 dtk/gambar, 6 dtk total), impor dinamis `html-to-image`, progres per halaman, satu `setCanvases` di akhir. |
| `src/components/templates/leafthrough/LeafThroughDemo.tsx` | Ditulis ulang: props `{ data }`, header (brand + 5 navigasi bagian + kredit), loader `data-preview-loading`, tips Indonesia, host `.leafthrough-sheets` off-screen, opsi kertas/cahaya hangat, keyboard `global`. |
| `src/components/templates/leafthrough/leafthrough.css` | Ditulis ulang: shell + design system `.lt-*` (cover, tentang, keahlian, plat, timeline, stats, kontak, rel spesifikasi), breakpoint 1100/900/640 + `max-height: 760px`. |
| `src/app/preview/leafthrough/page.tsx` | `async` + `revalidate = 300`, memuat `loadHomepageData(SITE_ID)` → `mapD1ToTemplateData`; metadata "Editorial Flipbook — Template Portofolio". |
| `src/components/landing/MagazineShowcase.tsx` | Polling `data-preview-loading` juga berlaku untuk `templateIdOf(img) === 'leafthrough'` (overlay live tidak menampilkan halaman kosong). |
| `public/landing/leafthrough.webp` | Tangkapan 1280×800 dibuat ulang dari spread **Karya 02** (halaman bergambar) versi data D1. |
| `public/leafthrough/pages/*.png` (12 file) + `artwork.ts` | **Dihapus** (6,4 MB artwork upstream). `public/leafthrough/LICENSE` tetap. |
| `src/components/templates/leafthrough/__tests__/` | `LeafThroughDemo.test.tsx` (5 test), `pages.test.tsx` (9 test), `fixture.ts` (baru). |
| `src/lib/constants.ts`, `CHANGELOG.md` | `APP_VERSION` → `1.3.105` + entri changelog. |
| `docs/tracker/INDEX_TRACKER.md` | Entri baru di daftar log. |

## Verifikasi

- `npx tsc --noEmit`: **0 error**.
- `npx eslint` (folder `leafthrough` + `MagazineShowcase.tsx`): **0 error / 0 warning**.
- `npm test`: **162 file / 1404 test PASS** (3 test baru; hanya peringatan jsdom `getContext` yang tidak berbahaya).
- Browser nyata (Playwright, dev server `:3000`):
  - Desktop 1440×900 & 1280×800: siap ±2,2–2,5 dtk, **0 error console/page**, navigasi Cover/Tentang/Karya/Pengalaman/Kontak melompat benar, penghitung `01 / 12` … `12 / 12`, drag membalik halaman.
  - Mobile 390×844 (touch): halaman 05 tampil utuh bersama rel spesifikasi, **0 overflow horizontal** (`scrollWidth = clientWidth = 390`), 0 error.
  - Rekaman hero: cover → tentang → karya 01 → karya 02, berakhir tenang di spread karya bergambar.

## Aset Hero (belum di-commit / belum diunggah)

- `UPLOAD SEMENTARA/leafthrough-hero.mp4` — 1440×900, **8,6 dtk**, **424 KB**, H.264 tanpa audio, faststart. Rekaman Playwright dipotong dengan `ffmpeg-static` agar tanpa layar pemuatan.
- Unggah manual oleh owner: **Admin → Video Hero → slot LeafThrough** (kompresi MP4 720p + poster otomatis di browser).

## Sisa / Belum

- **Belum di-deploy**; produksi masih `1.3.104`. Menunggu perintah owner.
- Template belum dijual: `orderable: false`, tidak ada di `src/lib/templates/registry.ts`. Menjadikannya produk (katalog, harga, gate versi) adalah pekerjaan terpisah.
- Nama kartu hero masih "LeafThrough"; penggantian nama produk menunggu keputusan owner.
