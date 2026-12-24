# Board "Loader per Template" + Pemilih Gaya Visual (v1.6.20)

**Tanggal:** 2026-12-21  
**Status:** 🟢 Completed — `tsc --noEmit` 0 error, `eslint` 0 error/warning pada `LoaderManagerForm.tsx`, test terkait loader (`HomepageLoaderGate.test.tsx`, `adminCrud.test.ts`, `constants.test.ts`) PASS. **Belum deploy.**

## Latar Belakang

Di mode owner, CRUD Loader Animasi punya 4 template demo (macOS Desktop, Infinite Canvas, Spatial Gallery, Majalah) yang harus dibuka satu per satu lewat tab switcher untuk mengatur/mengecek gaya loader-nya. Selain itu pemilih "Gaya Animasi" hanya berupa ikon + teks, sehingga Deck Reveal dan Hello terlihat sama dan admin harus memutar pratinjau layar penuh untuk tahu hasilnya.

## Perubahan

### 1. Board "Loader per Template" (multi-template / owner mode)
- Tab switcher lama (`role="tablist"`) diganti section **Loader per Template** dengan `<ul>` satu baris per template.
- Tiap baris menampilkan:
  - status titik hijau/abu + toggle **Aktif** (`role="switch"`),
  - dua chip gaya visual `HELLO` dan `DECK REVEAL` dalam `role="radiogroup"` (input radio asli, satu gaya per template),
  - tombol ▶ pratinjau per baris (membuka overlay dengan konfigurasi template tersebut),
  - tombol chevron untuk memilih template yang diatur di panel detail.
- Counter `x/y aktif` di header board.
- Klik nama template/chip/tombol chevron memilih template aktif panel detail.
- `updateActiveTemplate` digeneralisasi menjadi `updateTemplateConfig(templateKey, updates)`; saat multi-template semua template yang tersedia di-materialisasi ke `perTemplate` agar perubahan satu baris tidak bocor ke baris lain. Mirror root tetap mengikuti `os-desktop`.

### 2. Pemilih Gaya Visual
- Komponen baru `LoaderStyleVisual` (mini-stage dekoratif `aria-hidden`):
  - **Deck Reveal:** 3 cover Showcase asli ditumpuk (atau 3 layer placeholder cobalt bila belum ada cover) dengan latar mengikuti `backgroundColor` + counter kecil `[42]`.
  - **Hello:** wordmark `HELLO` oranye `#FF7A1A` di latar `#0D0D10` dengan aksen lime.
  - Animasi mikro saat hover/focus (`group-hover` / `group-focus-within`): lebar layer melebar, tracking huruf melebar — `motion-reduce:transition-none`.
- Komponen `LoaderStyleOptionCard` (kartu besar dengan mini-stage) dipakai di mode single-template (klien 1 template) menggantikan kartu ikon+teks lama.
- Ikon `Layers` dan `Type` yang tidak terpakai dihapus dari import.

### 3. Panel Detail & Pratinjau
- **Split view / master-detail:** Di layar lebar (`lg`), board jadi rail kiri 300px yang `sticky` (`top-4`) dan detail di kolom kanan; klik baris lain langsung mengganti detail tanpa scroll. Di layar sempit, detail tampil sebagai accordion tepat di bawah baris terpilih lewat `order` flex (`idx * 2` vs `selectedIdx * 2 + 1`) dengan wrapper `display: contents`; di `lg`, urutan direset (`!order-none`) dan wrapper menjadi rail `sticky`.
- Di mode multi-template, detail menampilkan ringkasan gaya terpilih (mini-stage + label) dan mengarahkan perubahan gaya lewat board — tidak menduplikasi kontrol.
- `LoaderPreviewOverlay` memakai `previewConfig` dan label `previewTemplateKey ?? effectiveTemplateKey` sehingga tombol ▶ baris mana pun memutar konfigurasi template yang benar.
- `imagesForTemplate(tplConfig)` menghitung cover efektif per template (pilihan tersimpan atau fallback 10 cover pertama, identik `HomepageLoaderGate`).

## File Dimodifikasi
- `src/app/workspace/system/components/LoaderManagerForm.tsx`
- `src/lib/constants.ts` (`APP_VERSION` → `1.6.20`)
- `CHANGELOG.md` (entri `1.6.20`)
- `docs/tracker/INDEX_TRACKER.md` (entri #44)
- `docs/tracker/logs/fitur_loader_board_visual_picker_2026_12_21.md` (file ini)

## Catatan
- Tidak ada tabel/API/schema baru — hanya memakai `perTemplate` yang sudah ada di blob `about`.
- `prefers-reduced-motion` dihormati pada semua animasi mikro; kontrol memakai radio/switch asli dengan focus ring cobalt.
