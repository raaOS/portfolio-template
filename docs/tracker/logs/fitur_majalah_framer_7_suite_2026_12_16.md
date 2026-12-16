# Log Pekerjaan — 7 Fitur Studio Bergaya Framer di Builder Majalah (v1.6.3)

- **Tanggal:** 2026-12-16
- **Status:** 🟢 Completed (terverifikasi lokal — belum deploy)
- **Versi:** `1.6.3`

## Ringkasan Permintaan User
User meminta implementasi seluruh 7 fitur bergaya Framer pada CRUD Builder Majalah (`leafthrough`):
1. Efek Muncul & Gerak per Blok (*Effects / Appear*)
2. Hover & Interaksi (*Zoom / Lift / Accent* + *Lompat ke Halaman* & *Salin Email*)
3. Stack / Susunan Otomatis (*Auto-Layout* vertikal/horizontal dengan *gap* & auto-reflow teks)
4. Tema Global Sekali Klik (*5 Preset Warna & Font Global*)
5. Header & Footer Master (*Global Component* + nomor halaman otomatis di halaman isi)
6. Pilih Banyak Blok (*Shift+Klik* & *Marquee*), Toolbar *Align & Distribute*, serta Ukur Jarak `Alt + Hover`
7. Switch Tampilan `Desktop` | `HP` (`390px` Mobile Reader Preview) langsung di toolbar

## Daftar File yang Dimodifikasi / Dibuat
- `src/types/magazine.ts` — Menambahkan tipe opsional `MagazineBlockEffect`, `MagazineBlockHover`, aksi `'page'` & `'copy-email'`, `MagazineStack`, token font `MagazineTheme`, serta `MagazineMaster`.
- `src/lib/magazine/schema.ts` — Memperluas skema Zod `z.strictObject` secara backward-compatible (semua field baru `.optional()`) dan membersihkan `stackId` yatim saat normalisasi halaman.
- `src/lib/magazine/editorOps.ts` — Menambahkan `MAGAZINE_THEME_PRESETS` (5 preset termasuk *Minimal Brutalism*), `applyThemePresetToDoc`, `createStackFromBlocks`, `updateStackOnPage`, `ungroupStackOnPage`, `reflowPageStacks` (auto-fit tinggi teks & geser saudara otomatis), `alignBlocksOnPage`, `distributeBlocksOnPage`, `moveBlocksOnPage`, dan `deleteBlocksFromPage`.
- `src/lib/magazine/transcript.ts` — Menambahkan `computeMagazineRevisionKey` (FNV-1a hash atas `theme`, `master`, dan `pages` untuk memicu re-rasterisasi 3D), serta dukungan hotspot `'page'`, `'copy-email'`, dan blok khusus `hover`.
- `src/components/templates/leafthrough/MagazineBlock.tsx` — Fallback font/warna ke `MagazineTheme`, dukungan class animasi appear (`animateEffects`), dan mode klik/hover DOM interaktif (`interactiveActions`).
- `src/components/templates/leafthrough/MagazineSheet.tsx` — Render Header & Footer Master + nomor halaman otomatis pada halaman `role === 'inner'`, warna kertas dari `theme.paper`, serta replay key animasi efek.
- `src/components/templates/leafthrough/MagazineDocument.tsx` — Meneruskan `doc.theme` dan `doc.master` ke setiap `MagazineSheet`.
- `src/components/templates/leafthrough/LeafThroughSite.tsx` & `src/components/templates/leafthrough/leafthrough.css` — Menjalankan aksi hotspot `'page'` (`goToPage`) & `'copy-email'` (clipboard + toast *"Email disalin"*), variasi visual hover hotspot, keyframes appear GPU-only (`opacity`/`transform`) dengan guard `prefers-reduced-motion`, dan `computeMagazineRevisionKey`.
- `src/components/admin/magazine-editor/PreviewDialog.tsx` — Menggunakan `computeMagazineRevisionKey` agar pratinjau 3D selalu merasterisasi ulang perubahan tema & master.
- `src/components/admin/magazine-editor/snapGuides.ts` — Menambahkan `computeDistanceGuides` (`Alt + Hover` antar-blok dan ke tepi halaman) serta `boxesIntersect`.
- `src/components/admin/magazine-editor/EditorCanvas.tsx` — Multi-select (`Shift + Klik` & *marquee drag*), multi-block drag 1-transaksi Undo, toolbar mengambang *Align / Distribute / Buat Stack / Hapus* (palet Minimal Brutalism flat tanpa shadow tebal), serta garis ukur jarak `Alt + Hover`.
- `src/components/admin/magazine-editor/Inspector.tsx` — Kontrol Preset Tema Global 1 Klik + Font Global, Header & Footer Master, Multi-Select & Stack Auto-Layout, Efek Muncul + tombol *Putar Efek*, serta Hover & Interaksi baru.
- `src/components/admin/magazine-editor/MobileReaderPreview.tsx` — Komponen baru bingkai pratinjau HP `390px` interaktif (*Halaman Visual* & *Mode Baca Teks*) langsung di dalam editor.
- `src/components/admin/magazine-editor/PageStrip.tsx`, `src/components/admin/magazine-editor/LayerList.tsx`, `src/components/admin/magazine-editor/BlockPalette.tsx`, `src/components/admin/magazine-editor/SmoothSelect.tsx`, & `src/components/admin/magazine-editor/MagazineEditor.tsx` — Integrasi state `selectedBlockIds`, switch toolbar `Desktop` | `HP`, shortcut keyboard (`Ctrl+A`, `Ctrl+G`, multi-nudge, multi-delete), replay efek, serta perombakan desain & layout panel **Halaman** dan **Layer** ke palet Minimal Brutalism (`#FFFFFF` + `#0D0D10` + `#1E45FB` + `#CDF22B`, flat tanpa shadow, tombol aksi kompak `min-h-0 min-w-0`).
- Unit & Integration Tests:
  - `src/lib/magazine/__tests__/schema.test.ts`
  - `src/lib/magazine/__tests__/editorOps.test.ts`
  - `src/lib/magazine/__tests__/transcript.test.ts`
  - `src/components/admin/magazine-editor/__tests__/snapGuides.test.ts`
  - `src/components/admin/magazine-editor/__tests__/MagazineEditor.test.tsx`
  - `src/components/templates/leafthrough/__tests__/MagazineSheet.test.tsx`
  - `src/components/templates/leafthrough/__tests__/LeafThroughSite.test.tsx`
- Versi & Changelog: `src/lib/constants.ts` (`1.6.3`) dan `CHANGELOG.md`.
