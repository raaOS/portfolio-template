# LeafThrough: Katalog Masonry, Hotspot Karya, & Drawer Cerita (v1.3.106, 2026-12-06)

## Laporan Owner

Lanjutan v1.3.105. Owner meminta demo LeafThrough tidak lagi menampilkan satu karya per dua halaman, tetapi **beberapa karya nyata (D1) dalam satu spread**. Semua efek majalah 3D (curl, bayangan, bulge, jitter, drag, spread) harus tetap utuh; penjelasan karya cukup muncul saat hover (teaser) dan klik (drawer). Template tetap **tidak dijual** (`orderable: false`, tidak ada di `src/lib/templates/registry.ts`), dan tombol "Pesan" tetap disembunyikan di koridor hero.

## Keputusan

| Pilihan | Alasan |
|---|---|
| **Masonry 3 kolom, lebar kolom tetap 250 px** | Pilihan owner. Lebar tetap + tinggi mengikuti rasio asli membuat karya tidak terpotong dan grid tetap rapi. |
| **Tinggi tile = tinggi gambar + caption 38 px** | Caption (nomor, judul, klien · tahun) ikut terukur di layout hotspot dan tidak menutupi gambar. |
| **Maks 10 karya, mengikuti `visibleProjectIds` + `maxIcons`** | Sama dengan perilaku ikon desktop admin; jumlah karya di majalah tidak berbeda dari yang dipilih owner. |
| **Hotspot diukur dari `[data-leafthrough-hit-area]`** | Koordinat kamera/curl milik engine tidak dihitung ulang; tombol mengikuti kotak halaman yang benar-benar dirender. |
| **Drawer `<dialog>` native** | Fokus, Esc, dan backdrop gratis dari platform; isi tetap HTML asli (bisa diseleksi), bukan canvas. |
| **Fallback "Daftar karya"** | Layout single-page (mobile/portrait) tidak punya spread, sehingga hotspot tidak bisa dipetakan; daftar memakai drawer yang sama. |

## Susunan Halaman (data demo: 21 project → 10 dipilih)

`cover → tentang (2) → indeks karya (3 halaman + 1 catatan) → pengalaman (2) → kontak` = **10 halaman**.

- **Indeks karya:** `CatalogPage` + `CatalogTileView`; pemadatan `packCatalogPage` (first-fit per kolom), pemagian `paginateCatalog` (greedy + perataan halaman terakhir). 4:5 (312,5 px gambar) hanya muat satu per kolom; 4:3 (187,5 px) bisa dua per kolom — inilah sebabnya jumlah tile per halaman 3–4.
- **Halaman catatan:** `CatalogNotePage` ditambahkan hanya bila jumlah halaman indeks ganjil (total halaman selalu genap).
- **Kapasitas:** grid `left 105, top 86, 814×630`; tile lebih sempit dari 250 px ditengahkan di kolom; tidak ada `object-fit: cover`.
- **Pemilihan gambar:** cover gambar → gambar galeri → poster item galeri → **poster side-car video** (`getVideoPosterSource`) → `gallery` → `comparison`; fallback terakhir plat tipografis.

## Perubahan File

| File | Perubahan |
|---|---|
| `src/components/templates/leafthrough/pages.tsx` | `CATALOG_GRID`, `projectAspect`, `selectWorks`, `pickProjectImage` (+ poster video side-car), `packCatalogPage`, `paginateCatalog`, `layoutCatalogPages`, `CatalogPage`, `CatalogTileView`, `CatalogNotePage`; `PAGE_ASPECT = PAGE_HEIGHT / PAGE_WIDTH`; transkrip halaman indeks; angka "Karya" memakai `selectWorks`. |
| `src/components/templates/leafthrough/LeafThroughDemo.tsx` | Pengukuran hotspot dari hit area (offset `CATALOG_GRID.left/top`), hanya saat spread & tidak `turning`, retry `settleHotspots`; kartu teaser hover; `WorkDrawer` + `WorkListDialog`; toggle "Daftar karya"; `onReady`. |
| `src/components/templates/leafthrough/WorkDrawer.tsx` (baru) | Dialog detail karya: deskripsi, narasi (dedupe paragraf), galeri, spesifikasi, tag, prev/next, Esc/backdrop. |
| `src/components/templates/leafthrough/WorkListDialog.tsx` (baru) | Daftar karya untuk layout single-page. |
| `src/components/templates/leafthrough/leafthrough.css` | Gaya katalog/tile/caption/hotspot/teaser/drawer/list + aturan responsif; reader diperlebar ke 1400 px; caption 38 px. |
| `src/components/templates/leafthrough/__tests__/pages.test.tsx` | Test masonry, rasio, pagination, note page, pemilihan karya, poster video side-car. |
| `src/components/templates/leafthrough/__tests__/LeafThroughDemo.test.tsx` | Test hotspot (termasuk offset margin grid), drawer, daftar karya. |
| `src/components/templates/leafthrough/__tests__/WorkDrawer.test.tsx` (baru) | Test isi drawer, dedupe narasi, navigasi. |
| `src/components/templates/leafthrough/__tests__/WorkListDialog.test.tsx` (baru) | Test daftar karya. |
| `src/lib/constants.ts`, `CHANGELOG.md` | `APP_VERSION` → `1.3.106` + entri changelog. |
| `public/landing/leafthrough.webp` | Tangkapan 1280×800 (38 KB) dibuat ulang dari spread masonry 04–05. |
| `docs/tracker/INDEX_TRACKER.md` | Entri 206. |

Catatan: `next-env.d.ts` yang berubah (`./.next/dev/types/...`) adalah efek `next dev` dan **tidak** termasuk perubahan fitur ini.

## Verifikasi

- `npx tsc --noEmit`: **0 error**.
- `npx eslint src/components/templates/leafthrough`: **0 error / 0 warning**.
- `npm test`: **164 file / 1.418 test PASS**.
- Browser nyata (dev server `:3000`, Chrome via `agent-browser`):
  - Desktop 1440×900, halaman Karya `04–05 / 10`: **10 tile** semuanya gambar nyata (`ph=0`), hotspot 7 pada spread yang terlihat; 3 kolom 250 px, tile 4:5 = 350,5 px (gambar 312,5 + caption 38).
  - Hover: kartu teaser muncul dan highlight tile aktif; klik membuka drawer "Manipulasi Foto Musik Alam"; **Berikutnya** → "Poster Eksperimental Jengah"; **Sebelumnya** kembali; Esc menutup.
  - Mobile 390×844: hotspot 0 (single-page), tombol **Daftar karya** membuka 10 item, item pertama membuka drawer; tanpa overflow horizontal.
  - Console: 0 error/page error.
- Aset hero: `public/landing/leafthrough.webp` dibuat ulang dari spread masonry 04–05 (1280×800, 38 KB). Rekaman `UPLOAD SEMENTARA/leafthrough-hero.mp4` baru: 1440×900, **9,6 dtk**, **290 KB**, alur cover → tentang → karya 04–05 → karya 06–07.

## Sisa

- **Belum di-deploy**; produksi masih `1.3.105`. Menunggu perintah owner.
- `UPLOAD SEMENTARA/leafthrough-hero.mp4` (baru) belum diunggah owner ke **Admin → Video Hero**.
- Template tetap tidak dijual; menjadikannya produk (registry, harga, gate versi) adalah pekerjaan terpisah.
