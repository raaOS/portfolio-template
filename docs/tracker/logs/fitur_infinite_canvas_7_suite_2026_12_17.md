# Log Pekerjaan — Perluasan Area Kanvas + 7 Fitur Moodboard Studio di Infinite Canvas (v1.6.5)

- **Tanggal:** 2026-12-17
- **Status:** 🟢 Completed (terverifikasi lokal — belum deploy)
- **Versi:** `1.6.5`

## Ringkasan Permintaan User
User menyetujui perluasan area kanvas (3 ukuran terukur) dan meminta implementasi seluruh 7 fitur baru pada CRUD Builder Infinite Canvas:
1. Sticky Notes / Memo Kertas (4 warna + tempelan + rotasi)
2. Label Zona / Judul Area di lantai kanvas (`S` / `M` / `L`)
3. Foto Lepas / Polaroid (`MediaPickerModal` + caption + tempelan + rotasi)
4. Ukuran Kartu Karya (`S` / `M` / `L` — Hero Highlight)
5. Panah / Garis Petunjuk (tarik titik pangkal & ujung langsung di kanvas, atau buat langsung dari Note / arahkan ke Kartu)
6. Tema Permukaan Meja 1 Klik (*Putih Studio*, *Kertas Hangat*, *Blueprint Arsitek*, *Meja Gelap*)
7. Upgrade Pengalaman Builder CRUD (*drag-pan* area kosong, zoom scroll, tombol *Acak Rapi* / *Grid Rapi*, & switch pratinjau `Desktop` | `HP` `390px`)

## Daftar File yang Dimodifikasi / Dibuat
- `src/lib/infinite-canvas/types.ts` — Memperluas kapasitas ke 20 kartu dan menambah tipe opsional `CanvasBoardSize`, `CanvasSurfacePreset`, `CanvasItemSize`, `CanvasNoteItem`, `CanvasZoneItem`, `CanvasPhotoItem`, & `CanvasArrowItem`.
- `src/lib/infinite-canvas/layout.ts` — Menambahkan `CANVAS_BOARD_BOUNDS` (3 ukuran), `getCanvasWorldBounds`, `CANVAS_SURFACE_PRESETS`, `resolveCardSizeMultiplier`, dan `createGridLayout`.
- `src/lib/infinite-canvas/attachments.ts` & `src/lib/infinite-canvas/schema.ts` — Validasi Zod strict (semua field baru `.optional()`, 100% backward-compatible dengan dokumen D1 lama) dan normalisasi clamp sesuai `boardSize`.
- `src/components/templates/infinite-canvas/components/CanvasDecorItems.tsx` — Komponen bersama renderer untuk Note, Label Zona, Foto Polaroid, dan SVG Panah Petunjuk (dipakai editor & publik).
- `src/components/templates/infinite-canvas/components/CanvasProject.tsx` & `src/components/admin/canvas-editor/EditorCard.tsx` — Dukungan ukuran kartu `sm` / `md` / `lg`.
- `src/components/admin/canvas-editor/EditorStage.tsx` — Drag-pan kanvas, zoom scroll mouse, 3 ukuran papan, 4 tema permukaan, drag & rotasi semua elemen, dan gagang tarik pangkal/ujung Panah.
- `src/components/admin/canvas-editor/CardList.tsx`, `Inspector.tsx`, `PreviewDialog.tsx`, & `CanvasEditor.tsx` — Tombol tambah Note/Zona/Foto/Panah, Inspector kontekstual 6 mode, auto-arrange, dan switch pratinjau `Desktop` | `HP`.
- `src/components/templates/infinite-canvas/InfiniteCanvasRenderer.tsx` & `CanvasMiniMap.tsx` — Sinkronisasi penuh seluruh elemen, tema permukaan, ukuran kartu, dan `worldBounds` dinamis di halaman publik.
- Test & Versi: `CanvasEditor.test.tsx`, `src/lib/constants.ts` (`1.6.5`), `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md`.
