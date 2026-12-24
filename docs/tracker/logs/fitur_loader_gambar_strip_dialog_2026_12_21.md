# `Gambar Loader`: Strip Rapat + Dialog Kelola Gambar (v1.6.21)

**Tanggal:** 2026-12-21  
**Status:** 🟢 Completed — `tsc --noEmit` 0 error, `eslint` 0 pada 3 file tersentuh, `vitest` `LoaderCoverDialog.test.tsx` **4/4 PASS**, ditinjau langsung di browser. **Belum deploy.**

## Masalah

Di panel CRUD Loader Animasi, section **Urutan Tumpukan Aset** (10 kartu besar) dan **Pilih Gambar dari Showcase** (semua cover Showcase dengan kartu besar yang sama) membuat cover yang sama tampil dua kali. Section menjadi sangat tinggi dan terlihat berantakan/tidak profesional.

## Solusi: Opsi B (disetujui owner) + sentuhan kreatif

### 1. Satu section `Gambar Loader` (main panel)
- Header: judul + `x/10 terpilih`, deskripsi singkat sesuai state, tombol **Kosongkan** (saat ada pilihan) dan **Kelola Gambar**.
- Strip thumbnail rapat `grid-cols-5` (10 cover = 2 baris seimbang):
  - Seluruh gambar = pegangan drag (pointer + keyboard via dnd-kit `useSortable`); `isDragging` memberi border/ring cobalt + shadow.
  - Badge `#1..#10` di kiri atas (cobalt untuk #1), label kecil **Pembuka** untuk #1.
  - Ikon grip muncul saat hover/focus; tombol hapus × di kanan atas `opacity-70` di mobile dan hover/focus di desktop.
- **Empty state otomatis:** 5 cover pertama ditampilkan bertumpuk (`-space-x-2`) + teks bahwa loader memakai cover Showcase pertama secara otomatis. Tidak ada grid kosong.

### 2. Komponen baru `LoaderCoverDialog.tsx`
- Native `<dialog>` via `showModal()` (top layer, focus & Escape bawaan); klik backdrop menutup; `onCancel` dicegah lalu memanggil `onClose`.
- Header: judul + nama template; tombol tutup.
- Toolbar: input cari berlabel sr-only (filter case-insensitive judul), counter `aria-live` `x/10`, tombol **Kosongkan**.
- Banner batas saat 10 terpilih: "Batas 10 gambar tercapai. Lepas salah satu cover untuk menggantinya."
- Grid 4 kolom (responsif 2/3/4) dengan `role="checkbox"` + `aria-checked` + `aria-label` deskriptif, badge `#urutan` cobalt pada yang terpilih, cover non-terpilih `disabled` + redup saat penuh, hover zoom `scale-[1.04]` yang menghormati `prefers-reduced-motion`.
- Empty state saat Showcase tanpa cover / hasil pencarian kosong dengan pesan jujur.
- Footer: keterangan bahwa pilihan masuk formulir dan diterapkan lewat Simpan, tombol **Selesai**.

### 3. Perilaku data
- Tidak ada schema/API baru — dialog dan strip membaca/menulis `imageProjectIds` yang sama lewat `toggleProject`, `removeProject`, `handleDragEnd`, `updateActiveTemplate`.
- Komponen `SortableLayerItem` lama diganti `SortableCoverTile`; ikon `Circle` tidak lagi dipakai.

## File
- `src/app/workspace/system/components/LoaderManagerForm.tsx`
- `src/app/workspace/system/components/LoaderCoverDialog.tsx` (baru)
- `src/app/workspace/system/components/__tests__/LoaderCoverDialog.test.tsx` (baru, 4 tes)
- `src/lib/constants.ts` (`APP_VERSION` → `1.6.21`)
- `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md`, log ini.
