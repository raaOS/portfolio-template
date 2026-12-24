 s# Rombak UI/UX CRUD Workspace: Modul Showcase (v1.6.15)

- **Tanggal:** 2026-12-19
- **Status:** 🟢 Completed & terverifikasi lokal (`tsc` 0 error, `eslint src` 0 error, `vitest` **237/237 file / 1.874/1.874 tes PASS** — 236/237 run penuh + 1/1 `MagazineEditor.test.tsx` 6/6 PASS ulang tanpa kontensi CPU; `unslop-anything detect` 88 → 2 minor false-positive)
- **Catatan Deploy:** Belum deploy (perubahan lokal).

## Keputusan Owner yang Dikunci Sebelum Implementasi

1. **Penamaan:** Diseragamkan ke **`Showcase`** (menggantikan "Proyek Karya", "Karya", "Projects Management", "Project").
2. **AI & Viral Stats (Opsi 2A):** Dihapus penuh dari UI Editor (`ProjectAIHelper`, `AIContentSection`, `AIViralSection`, input manual pemalsu Likes/Shares/InitialCommentCount, serta gerbang "Pilih Metode Pengisian Proyek"). Pertahankan hanya toggle **Izinkan Komentar Pengunjung** + panel **Kelola Komentar Pengunjung**.
3. **Daftar Showcase:** Penambahan pencarian instan, filter status (`Semua` / `Tayang` / `Draf`), dan toggle tampilan **Grid | List**.
4. **Cakupan:** Halaman daftar + editor Showcase (`AdminProjectsClient` + `ProjectForm` & subkomponennya) yang berlaku lintas macOS, Spatial, Canvas, dan Majalah; `File Explorer` & `Event Pages` di giliran modul berikutnya.

## Ringkasan Perubahan

1. **Penyeragaman Penamaan & Bahasa Indonesia:**
   - Mengganti label menu/halaman menjadi **Showcase** di `registry.ts`, `ContentWorkspace.tsx`, `projects/page.tsx`, `PetaFiturPanel.tsx`, dan `LoaderManagerForm.tsx`.
   - Menerjemahkan seluruh pesan validasi (`useProjectForm.ts`), toast (`useAdminProjects.ts`), error state, dan label form ke Bahasa Indonesia natural tanpa jargon IT (`D1 Connected`, `semua relasi-nya`, `Konten & Salin Proyek`).
2. **Halaman Daftar Showcase (`AdminProjectsClient`, `ProjectToolbar`, `ProjectCard`, `Pagination`, `ProjectCardSkeleton`):**
   - Menghapus duplikasi status `D1 Connected` dan `DataConnectionModal` dari toolbar (sudah ada di Top Bar Workspace); ikon perisai menjadi tombol teks jelas **`Filter Komentar`**.
   - Menambahkan pencarian instan, filter status (`Semua` / `Tayang` / `Draf`), toggle **Grid | List**, dan bar aksi massal kontekstual Minimal Brutalism.
   - Memperbaiki interaksi kartu/baris: klik cover atau judul langsung membuka **Edit Showcase**; drag-and-drop urutan memakai **drag handle eksplisit** (`GripVertical`, otomatis nonaktif saat filter/cari aktif dengan keterangan halus); checkbox & badge status **`Tayang` / `Draf`** selalu dapat diakses tanpa bergantung hover; hapus massal memakai `ConfirmDialog` (menghapus `window.confirm()`).
   - Melengkapi error state dengan tombol **`Coba lagi`** dan empty state dengan tombol langsung **`Tambah Showcase Pertama`** / **`Tampilkan semua showcase`**.
3. **Editor Showcase (`ProjectForm`, `ProjectWindowModal`, `ProjectMediaStage`, `ProjectEditorPanel`, `ProjectNarrative`, `ProjectGalleryManager`, & subkomponen `basic-info`):**
   - Palet Minimal Brutalism flat tanpa shadow (`#FFFFFF`, `#F8F8F6`, `#0D0D10`, `#1E45FB`, `#CDF22B`), tipografi label ≥12px, target sentuh ≥32px, `htmlFor`/`id` lengkap, dan focus ring `#1E45FB`.
   - Menghapus modal drag (`transform: translate3d`) yang sebelumnya merusak `position: fixed` modal anak, serta menambahkan switcher status **`Tayang` / `Draf`** di header, tombol **`Simpan sebagai Draf`** di footer, dan **guard perubahan belum disimpan (`isDirty`)** saat menutup modal.
   - Memindahkan input tautan URL keluar dari atas preview foto ke disclosure **`Pakai tautan URL manual`**, mengganti `ProjectInteractionBar` tiruan (yang memiliki tombol Translate mati & Share aneh) dengan tombol **`Kelola Komentar Pengunjung (N)`**, serta memberi kontras solid pada pill dimensi & label `Before`/`After`.
   - Mengganti nested SVG browser-tabs di `ProjectEditorPanel` & `ProjectNarrative` menjadi tab 1 tingkat (`Detail` | `Cerita Proses` | `Galeri`) dan 3 textarea cerita vertikal yang langsung terbaca sekaligus.
   - Memperbaiki default `initialCommentCount: 0` (mencegah komentar bot otomatis pada showcase baru) dan default `software: []` (tidak lagi memaksa `['photoshop']`).
   - Meningkatkan Galeri agar mendukung **multi-upload (`multiple`)** dengan 1 dialog preset kompresi, tombol kontrol selalu terlihat tanpa hover, dan konfirmasi sebelum menghapus grup yang masih berisi media.
   - Memperbaiki `ProjectSoftwarePickerModal` dengan React Portal, `role="dialog"`, dan tutup `Esc`.
   - Menghapus 3 berkas dead code UI AI (`ProjectAIHelper.tsx`, `AIContentSection.tsx`, `AIViralSection.tsx`).

## Daftar File Dimodifikasi / Dihapus

- `src/lib/constants.ts` (bump `APP_VERSION` → `1.6.15`)
- `CHANGELOG.md`
- `src/hooks/useProjectForm.ts` & `src/hooks/useProjectForm.test.tsx`
- `src/app/workspace/hooks/useAdminProjects.ts`
- `src/app/workspace/projects/page.tsx`
- `src/app/workspace/projects/AdminProjectsClient.tsx`
- `src/app/workspace/projects/components/ProjectToolbar.tsx`
- `src/app/workspace/projects/components/ProjectCard.tsx`
- `src/app/workspace/projects/components/Pagination.tsx`
- `src/components/admin/ProjectCardSkeleton.tsx`
- `src/app/workspace/desktop/registry.ts`
- `src/app/workspace/desktop/panels/PetaFiturPanel.tsx`
- `src/app/workspace/system/components/LoaderManagerForm.tsx`
- `src/components/admin/canvas-editor/ContentWorkspace.tsx`
- `src/components/admin/canvas-editor/__tests__/CanvasEditor.test.tsx`
- `src/components/admin/project-form/ProjectForm.tsx`
- `src/components/admin/project-form/ProjectBasicInfo.tsx`
- `src/components/admin/project-form/ProjectNarrative.tsx`
- `src/components/admin/project-form/ProjectGalleryManager.tsx`
- `src/components/admin/project-form/projectFormConstants.ts`
- `src/components/admin/project-form/projectFormUtils.ts`
- `src/components/admin/project-form/types.ts`
- `src/components/admin/project-form/hooks/useProjectPurge.ts`
- `src/components/admin/project-form/components/ProjectWindowModal.tsx`
- `src/components/admin/project-form/components/ProjectStepActions.tsx`
- `src/components/admin/project-form/components/ProjectMediaStage.tsx`
- `src/components/admin/project-form/components/ProjectEditorPanel.tsx`
- `src/components/admin/project-form/components/MediaStageUrlInput.tsx`
- `src/components/admin/project-form/components/GalleryGroup.tsx`
- `src/components/admin/project-form/components/GalleryItem.tsx`
- `src/components/admin/project-form/components/basic-info/ProjectMetadataFields.tsx`
- `src/components/admin/project-form/components/basic-info/ProjectTagEditor.tsx`
- `src/components/admin/project-form/components/basic-info/ProjectTemplateVisibility.tsx`
- `src/components/admin/project-form/components/basic-info/ProjectSoftwareSection.tsx`
- `src/components/admin/project-form/components/basic-info/SoftwareToolCard.tsx`
- `src/components/admin/project-form/components/basic-info/ProjectSoftwarePickerModal.tsx`
- `src/components/admin/project-form/components/basic-info/ProjectTelemetryFields.tsx`
- `src/components/admin/project-form/components/basic-info/constants.ts`
- **Dihapus:** `ProjectAIHelper.tsx`, `AIContentSection.tsx`, `AIViralSection.tsx`

## Revisi Visual dari Review Browser Owner (9 Screenshot)

1. **Akar bug overlap & beda tinggi tombol (Gambar 1, 2, 3, 5, 7):** Ditemukan aturan global `button { min-height: 44px; min-width: 44px; }` di `src/app/globals.css:273` yang memaksa seluruh `<button>` kompak melebar keluar dari wadahnya sementara `<label>` tetap 36px (`h-9`). Diperbaiki di akar dengan reset terisolasi `.ws-shell button / .ws-modal-root button { min-height: 0; min-width: 0; }` di `admin-desktop.css` + kelas `ws-modal-root` pada modal portal & container Showcase (tanpa mengubah `globals.css` situs publik).
2. **Penghapusan border & background kotak pada kontrol sekunder (Gambar 4–9):** Seluruh tombol filter status (`Semua`/`Tayang`/`Draf`), `Pilih Semua`, `Grid`/`List`, filter template, `Edit`/`Hapus` kartu, kontrol atas kartu (`checkbox`, `GripVertical`, `Tayang`/`Draf` dipindah ke bar atas bersih di atas cover), `Tampilkan di Template`, `Perangkat Lunak & Alat`, `Tag`, `Ganti media cover` (`AdminFileUpload variant="button"` dengan `buttonLabel`), `Hapus Cover`, tab editor, dan pagination kini tampil bersih **borderless tanpa background kotak** — warna default hitam (`#0D0D10`) dan berubah warna sesuai konteks saat hover/aktif (biru `#1E45FB`, hijau status Tayang, merah `#DC2626` untuk aksi hapus).
3. **Revisi Visual Putaran 2 (2 Screenshot):** Menghapus seluruh garis bawah `border-b-2` pada tombol aktif di seluruh modul Showcase (`ProjectToolbar`, `AdminProjectsClient`, `Pagination`, `ProjectWindowModal`, `ProjectMediaStage`, `ProjectEditorPanel`, `ProjectSoftwarePickerModal`) sehingga indikator aktif cukup warna teks & bobot huruf; mengganti checkbox native browser yang kaku dengan lingkaran centang kustom halus (`ProjectTemplateVisibility`, `ProjectCard`) dan toggle switch iOS/macOS (`ProjectTelemetryFields`).

## Modul 2 — Grup Accordion `About Me` + `Bio & Status` + `Cara Kerja` (Opsi A)

- **Keputusan Owner:** Menggabungkan 4 CRUD yang mengisi jendela `About Me` ke dalam 1 accordion sidebar **`About Me`** (`Bio & Status`, `Pengalaman & CV`, `Keahlian`, `Cara Kerja`), memisahkan `Bio & Status` tanpa sub-tab internal, dan menyederhanakan `Cara Kerja` (Opsi A: Judul + Subjudul + 5 langkah Judul/Deskripsi + toggle `Tampilkan di halaman About`).
- **Perubahan Utama:**
  - `src/app/workspace/desktop/types.ts`, `registry.ts`, `AdminDesktopShell.tsx`, `admin-desktop.css`, `WindowContentRenderer.tsx`: dukungan `navGroup` accordion collapsible di sidebar + panel baru `WorkflowPanel.tsx` (`appId: 'workflow'`) + breadcrumb `About Me / <sub-modul>`.
  - `src/app/workspace/desktop/panels/ProfilePanel.tsx`, `src/app/workspace/content/components/ProfessionalSectionForm.tsx`, `src/app/workspace/content/profile/page.tsx`: rombak ke *Editorial Minimalist* (`Bio & Status`, tanpa sub-tab internal).
  - `src/components/admin/about/DesignPhilosophyForm.tsx`, `src/types/about.ts`, `src/lib/validations/adminCrud.ts`, `src/app/api/about/philosophy/route.ts`: Opsi A (toggle `enabled`, 5 langkah datar Judul + Deskripsi; properti teknis `color`/`icon`/`loopTargets`/`subSteps` tetap dipertahankan di payload untuk kompatibilitas `FlowchartProcess`).
  - `src/components/os/windows/AboutContent.tsx`, `CanvasAboutModal.tsx`, `CanvasLeftDrawer.tsx`: menyembunyikan tab/blok Design Thinking saat `designPhilosophy.enabled === false`.
  - `src/components/admin/canvas-editor/ContentWorkspace.tsx` & `PetaFiturPanel.tsx`: sinkronisasi label & akses `Cara Kerja`.

## Modul 3 — `About Me → Pengalaman & CV` (Interactive Timeline — Opsi A)

- **Keputusan Owner:** (1) Hapus `Global Statistics` dari UI (tidak tampil di situs publik), (2) Ganti input URL logo perusahaan menjadi upload gambar yang berfungsi sampai ke tampilan CV publik, (3) Gunakan layout **Opsi A — Interactive Timeline**.
- **Perubahan Utama:**
  - `AdminExperienceClient.tsx`, `ExperienceCard.tsx`, `ExperienceForm.tsx`, `useAdminExperience.ts`, `experience/page.tsx`: Interactive Timeline dengan drag-and-drop urutan (`@dnd-kit/sortable`), filter `Semua`/`Publik`/`Draf`, klik baris untuk inline edit, editor poin pencapaian interaktif (`Enter`/`Backspace`, tanpa split koma), dan upload logo perusahaan via `AdminFileUpload` (`folder="experience"`).
  - Dihapus: `src/app/workspace/content/experience/components/StatsSection.tsx` (dead code).
  - Situs publik (`CVTab.tsx`, `CanvasAboutModal.tsx`, `CanvasLeftDrawer.tsx`, `SpatialInfoOverlay.tsx`): menampilkan logo perusahaan (`imageUrl`) bila terisi dan menyaring item berstatus `Draf` (`isActive === false`).

## Modul 4 — `About Me → Keahlian` (Opsi A: 1 Halaman Vertikal 2 Seksi)

- **Keputusan Owner:** (1) Jadikan 1 halaman vertikal 2 seksi tanpa tab — Hard Skills di atas, Soft Skills di bawah (Opsi A), (2) Hapus tombol AI Auto-Fill (`/api/ai/suggest-skills`).
- **Perubahan Utama:**
  - `SkillsPanel.tsx` & `skills/page.tsx`: 1 sumber kebenaran, layout vertikal *Editorial Minimalist* tanpa tab dan tanpa kartu pembungkus luar.
  - `useHardSkills.ts`, `HardSkillsManager.tsx`, `SkillListItem.tsx`, `SkillEditor.tsx`: drag-and-drop urutan (`@dnd-kit/sortable`), klik baris untuk inline edit, toggle switch `Publik`/`Draf` langsung di baris aksi, hapus tombol AI rusak, tambah unggah ikon (`AdminFileUpload`) + cari ikon otomatis + URL manual terlipat, editor poin kemampuan interaktif (`Enter`/`Backspace`).
  - `SoftSkillsSectionForm.tsx`: default item baru `Publik` (`isDraft: false`), toggle switch `Publik`/`Draf`, auto-save otomatis tanpa tombol biru ganda.

## Modul 5 — `About Me → Galeri Foto` (Opsi 1 Grid + Opsi P1 Editorial Masonry & Lightbox)

- **Keputusan Owner:** Ganti `Arsip Galeri` menjadi **`Galeri Foto`** pribadi (bukan aset project), gabungkan ke accordion **`About Me`**, lengkapi toggle on/off global, upload dengan popup kualitas kompresi + format nama file rapi (`about-gallery/galeri-foto-YYYYMMDD-HHmmss`), serta 4 foto dummy editorial high-fashion asli.
- **Perubahan Utama:**
  - `src/types/about.ts`, `src/lib/validations/adminCrud.ts`, `src/lib/services/aboutService.ts`, `src/constants/photoGallery.ts`: schema `photoGallery` di `AboutData` + auto-cleanup R2 di `extractAboutAssets`.
  - `src/components/admin/GalleryManager.tsx`, `ArchivePanel.tsx`, `archive/page.tsx`, `registry.ts`, `ContentWorkspace.tsx`, `PetaFiturPanel.tsx`: Grid Galeri Interaktif ala Apple Photos (`@dnd-kit/sortable`), multi-upload dengan `CompressionPresetDialog`, toggle `Publik`/`Draf`, inline caption/lokasi.
  - `src/components/shared/AboutPhotoGallery.tsx` + `AboutContent.tsx`, `CanvasAboutModal.tsx`, `CanvasLeftDrawer.tsx`, `SpatialInfoOverlay.tsx`: Editorial Masonry + Lightbox keyboard-accessible di seluruh template publik.
  - Aset dummy asli: `public/images/about-gallery/galeri-foto-20261220-01.jpg` s.d. `04.jpg`.

## Modul 6 — `Folder Project` (Hapus `Label & Tag` & `Event Pages`) + PDF Reader Hybrid (`LeafThrough` 3D)

- **Keputusan Owner:** Hapus `Label & Tag` & `Event Pages` dari sidebar; ganti nama `File Explorer` → **`Folder Project`** (Gambar + PDF); pasang **Opsi 3 Hybrid** untuk PDF (`macOS Preview` + tombol switch **`Mode Buku`** memakai `leafthrough/react` `layout="auto"` di Desktop, Tablet, dan HP).
- **Perubahan Utama:**
  - `src/app/workspace/desktop/registry.ts`, `registry.test.ts`, `PetaFiturPanel.tsx`: hapus `labels` & `eventPages`, rename `explorer` → `Folder Project`.
  - `src/lib/media/uploadHelpers.ts` & `src/app/api/admin/upload/route.ts`: dukungan `application/pdf` (validasi magic bytes `%PDF-`, batas 30 MB, ekstensi kanonik `.pdf`).
  - `src/app/workspace/projects/explorer/AdminExplorerClient.tsx`, `MoveDialog.tsx`, `page.tsx`, `useExplorerUploadQueue.ts`: rombak ke *Editorial Minimalist* + terima `.pdf` di input file.
  - `src/components/os/windows/ExplorerWindow/ExplorerPdfViewer.tsx`, `ExplorerPdfBookStage.tsx`, `InlineFilePreview.tsx`, `FileThumbnail.tsx` + `public/pdf.worker.min.mjs`: macOS Preview + Mode Buku 3D `LeafThrough` (`layout="auto"`).
4. **Revisi Visual Putaran 3 (2 Screenshot) + Penguncian Standar Workspace:** Menghapus seluruh double-border saat fokus pada input/textarea (`focus:border-[#1E45FB] focus:outline-none`), mengganti semua checkbox & toggle dari `<input className="sr-only">` (penyebab bug double ceklis) ke `<button role="checkbox">` (ikon tunggal `Circle`/`CheckCircle2` tanpa border/background) dan `<button role="switch">`, serta mengunci standar selera Workspace CRUD secara permanen di `docs/agent-context/11_UI_UX_DESIGN_RULES.md`.
5. **Revisi UX Mode `Pilih` ala Apple Photos + Penamaan Status `Publik / Draf`:** Lingkaran pilih disembunyikan di tampilan normal agar tidak ambigu; tombol toolbar menjadi **`Pilih`**, dan label status diseragamkan dari `Tayang` → **`Publik`** (`Publikasikan`, `Simpan & Publikasikan`) agar langsung dipahami pengguna awam.
6. **Verifikasi akhir:** `tsc --noEmit` 0 error, `eslint` 0 error, `vitest` 4 file terkait 30/30 PASS.

## Lanjutan — Rombak Total UI/UX Modul Info Profil (`v1.6.15`)

- **File dimodifikasi:**
  - `src/app/workspace/desktop/panels/ProfilePanel.tsx`
  - `src/app/workspace/content/components/ProfessionalSectionForm.tsx`
  - `src/components/admin/about/DesignPhilosophyForm.tsx`
  - `src/app/workspace/content/profile/page.tsx` (hapus duplikasi, langsung bungkus `ProfilePanel`)
- **Perubahan utama (mengikuti standar Editorial Minimalist di `11_UI_UX_DESIGN_RULES.md`):**
  - Menghapus 3 lapis kotak bersarang (`card > gray box > white card`), shadow, dark mode yatim, dan garis bawah `border-b-2` pada tab.
  - Menambahkan header **Info Profil** + subjudul lokasi tampil yang jelas (halaman About / Tentang di 4 template + konteks Infinite Canvas).
  - Mengganti dropdown status ketersediaan menjadi pilihan 1-klik borderless **`Tersedia` / `Terbatas` / `Penuh`**, memperbaiki tombol unggah/hapus foto profil (borderless, default hitam, hover biru/merah), serta menambahkan feedback tersimpan + cleanup timer.
  - Merombak **Alur Kerja & Filosofi** (`DesignPhilosophyForm`): daftar fase bersih tanpa warna-warni pastel, target revisi memakai `<button role="checkbox">` ikon tunggal, input 1 garis border tanpa double-border, dan bahasa 100% Indonesia natural.
- **Verifikasi:** `tsc --noEmit` 0 error, `eslint` 0 error, `vitest` (`CanvasProfileAvatar.test.tsx` + `CanvasEditor.test.tsx`) **13/13 PASS**.

## Modul 7 — Zona `Tampilan` (Accordion `Desktop` + `Loader Animasi` Pratinjau & Per-Template + Fix Bug Skip Loader Live-Web)

- **Keputusan Owner:** Opsi 1 (Accordion **`Desktop`**: `Wallpaper`, `Ikon Desktop`, `Dock`, `Catatan Tempel` + **`Loader Animasi`** mandiri) dengan pratinjau langsung, drag-and-drop urutan aset tumpukan, konfigurasi per-template (Owner Mode + klien multi-template; tersembunyi untuk klien single-template), serta perbaikan bug skip loader saat membuka kartu demo dari tumpukan halaman utama storefront (khususnya `macOS Desktop`).
- **Akar Masalah Bug Live-Web Skip Loader yang Ditemukan & Diperbaiki:**
  1. `src/app/preview/[template]/page.tsx` dan route statis `src/app/preview/leafthrough/page.tsx` sebelumnya sama sekali tidak memuat `loaderConfig` dan tidak me-render `<HomepageLoaderGate>`.
  2. `src/app/layout.tsx` (inline script) & `src/components/os/hooks/useBootSequence.ts` menandai `data-os-booted="true"` setiap kali `document.referrer` berasal dari host yang sama — karena kartu tumpukan demo ada di `/` (host yang sama dengan `/preview/os-desktop`), animasi boot bawaan `os-desktop` ikut ter-skip.
  3. `src/components/shared/HelloIntro.tsx` langsung `return null` saat `isEmbedded === true` (iframe demo storefront), sehingga gaya `hello` ter-skip di seluruh demo iframe.
  4. `HomepageLoaderGate` sebelumnya hanya memakai satu flag `sessionStorage` global (`portfolio_loader_played`), yang men-skip demo kedua dalam satu sesi; kini mendukung `alwaysPlay` untuk `/preview/*` + `allowEmbedded` pada `HelloIntro`.
- **File Dimodifikasi / Dibuat:**
  - Schema & runtime loader: `src/types/about.ts`, `src/lib/loaderConfig.ts` (NEW), `src/lib/validations/adminCrud.ts`, `src/components/shared/HomepageLoaderGate.tsx`, `src/components/shared/HelloIntro.tsx`, `src/components/os/hooks/useBootSequence.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/preview/[template]/page.tsx`, `src/app/preview/leafthrough/page.tsx`.
  - Sidebar & panel Zona Tampilan: `src/app/workspace/desktop/registry.ts`, `src/app/workspace/desktop/registry.test.ts`, `src/app/workspace/desktop/AdminDesktopShell.tsx`, `src/app/workspace/desktop/WindowContentRenderer.tsx`, `src/app/workspace/desktop/panels/PetaFiturPanel.tsx`, `src/app/workspace/desktop/panels/AppearancePanel.tsx`, `src/app/workspace/desktop/panels/DesktopIconsPanel.tsx` (NEW), `src/app/workspace/desktop/panels/DockPanel.tsx`, `src/app/workspace/desktop/panels/WidgetsPanel.tsx`, `src/app/workspace/desktop/panels/LoaderPanel.tsx`, `src/app/workspace/system/loader/page.tsx`.
  - Form CRUD Zona Tampilan: `src/app/workspace/system/components/DesktopProjectsForm.tsx`, `src/app/workspace/system/components/DockConfigForm.tsx`, `src/app/workspace/system/components/StickyNotesManager.tsx`, `src/app/workspace/system/components/LoaderManagerForm.tsx`.
  - Unit test: `src/components/shared/__tests__/HomepageLoaderGate.test.tsx`.
- **Verifikasi:** `tsc --noEmit` 0 error, `eslint` 0 error, `vitest` 5 file terkait **107/107 PASS**, `unslop-anything detect` **0 findings**.

## Modul 7B — Revisi Interaktif Zona `Tampilan` (Per-Wallpaper Blur, Live Desktop Studio, Visual macOS Dock, & Catatan Tempel Adaptif)

- **Keputusan Owner:**
  - **A (Wallpaper):** Hapus kotak deskripsi "Kompresi Gambar & Video / Popup Saat Unggah" & judul dobel; pindahkan kontrol `Blur` ke baris ikon `Edit` & `Hapus` di dalam kartu wallpaper sebagai **blur per wallpaper** (`Wallpaper.blur`, fallback `WallpaperConfig.blur`).
  - **B (`Tata Letak Desktop` — Live Desktop Studio):** Pindah total mode edit tata letak Admin dari halaman publik `/` ke Workspace; bangun panggung live 16:10 (`1440×900` persentase) untuk atur posisi, ukuran, dan tumpukan (`z-index`) ikon Showcase, catatan tempel, & jendela `About Me`, plus rak horizontal aset Showcase dengan animasi spring masuk/keluar (`motion/react` `LayoutGroup`).
  - **C (Dock):** Tampilan bilah kaca menyerupai macOS Dock asli + bubble terkunci saat ikon diklik (`Publik`/`Sembunyi`, `Ubah Nama`, `Ganti Ikon`, geser urutan `←`/`→`, `Reset` bawaan — tanpa Tong Sampah agar tidak menyesatkan).
  - **D (Catatan Tempel):** Seluruh kartu mengikuti warna kertas yang dipilih + pasangan warna tinta, ikon, dan toolbar adaptif berkontras tinggi.
- **Simulasi Human Error & Bug Tersembunyi yang Ditemukan & Langsung Diperbaiki:**
  1. **Blur bocor antar wallpaper:** Mengubah blur Wallpaper A sebelumnya meninggalkan `wallpaperConfig.blur` global yang bocor ke Wallpaper B yang belum diedit → diperbaiki dengan normalisasi `blur` eksplisit ke seluruh koleksi + clear global `blur: 0`, plus debounce fallback `350ms` untuk drag sentuh/keluar kartu.
  2. **Klik selesai drag di panggung mendeseleksi elemen:** `pointerup` di luar kartu memicu `onClick` latar panggung → diperbaiki dengan `didDragRef` guard.
  3. **Double-click cepat pada rak aset membuat ikon duplikat:** Diperbaiki dengan guard duplikat di dalam functional updater `setIcons((prev) => ...)`.
  4. **Simpan 0 ikon proyek di Studio ter-reset ke semua proyek di halaman publik:** `DesktopEnvironment` kini menghormati `visibleProjectIds: []` ketika `iconPositions['shortcut-home']` tersimpan, dan `desktopLayoutUtils` tidak lagi memaksa pisah ikon bertumpuk (`zIndex`) yang punya `savedPos`.
  5. **Teks `contentEditable` hilang saat klik `Simpan Perubahan` cepat:** `AdminNoteEditor` kini menyinkronkan setiap ketikan secara langsung dengan `isFocusedRef` guard (anti kursor loncat) + `StickyNotesManager` mendapat `isDirty` & `beforeunload`.
  6. **Label Dock berisi spasi kosong (`"   "`) membuat tooltip kosong:** `DockConfigForm` kini men-trim label saat blur/Enter dan menampilkan peringatan bila ke-5 ikon disembunyikan.
  7. **Ukuran handle resize terlalu kecil di HP:** Ditambahkan tombol langkah `−` / `+` Ukuran di bar inspector `About Me` & `Catatan Tempel` serta perbesar area sentuh handle sudut.
- **File Baru / Dimodifikasi:** `src/types/about.ts`, `src/lib/validations/adminCrud.ts`, `src/app/api/about/wallpaper-collection/route.ts`, `src/components/os/ui/DesktopBackground.tsx`, `src/components/os/core/DesktopEnvironment.tsx`, `src/components/os/utils/windowFactory.tsx`, `src/components/os/utils/desktopLayoutUtils.ts`, `src/app/workspace/hooks/useAdminSystem.ts`, `src/app/workspace/desktop/registry.ts`, `src/app/workspace/desktop/panels/PetaFiturPanel.tsx`, `src/app/workspace/desktop/panels/DockPanel.tsx`, `src/app/workspace/desktop/panels/DesktopIconsPanel.tsx`, `src/app/workspace/system/components/WallpaperManager.tsx`, `src/app/workspace/system/components/WallpaperCard.tsx`, `src/app/workspace/system/components/DockConfigForm.tsx`, `src/app/workspace/system/components/StickyNotesManager.tsx`, `src/app/workspace/system/components/AdminNoteEditor.tsx`, `src/app/workspace/system/components/AdminNoteToolbar.tsx`, `src/app/workspace/system/components/desktopStudioMath.ts` (NEW), `src/app/workspace/system/components/DesktopLayoutStudio.tsx` (NEW), `src/app/workspace/system/components/DesktopProjectsForm.tsx`, `src/app/workspace/system/components/__tests__/desktopStudioMath.test.ts` (NEW).
- **Verifikasi Akhir:** `tsc --noEmit` 0 error, `eslint` 0 error (21 file), `vitest` 5 file terkait **105/105 PASS**.

## Modul 8 — Sistem Simpan Terpadu `SaveActionBar` (Manual Save + Bar Progress + Animasi Ceklis + Anti Spam Toast)

- **Keputusan Owner:** Hentikan spam notifikasi toast pada simpan otomatis di seluruh Workspace CRUD; terapkan pola hybrid dengan 1 komponen reusable **`SaveActionBar`** yang tetap menampilkan **bar progress animasi** saat proses simpan berjalan, **animasi ceklis berhasil**, dan **penjelasan alasan gagal spesifik + tombol `Coba Lagi`**.
- **File Baru:**
  - `src/lib/admin/saveFeedback.ts` (`formatSaveError`, `extractApiErrorMessage`, `SaveResult`, `SaveBarStatus`)
  - `src/components/admin/SaveActionBar.tsx` (`SaveActionBar` + `useSaveBar` dengan `editVersionRef` anti-race saat user mengetik selama simpan berlangsung, kunci double-submit, `allowSupersede` antrean 1-slot untuk aksi 1-klik cepat, serta `beforeunload` otomatis)
  - `src/components/admin/__tests__/SaveActionBar.test.tsx` (5 unit test skenario sukses, gagal + retry, race edit-saat-simpan, dan terjemahan error HTTP/jaringan)
- **File Terintegrasi:**
  - Hooks: `useAdminSystem.ts` (`saveSystem`), `useAdminContent.ts` (`saveContent`), `useHardSkills.ts`, `useAdminExperience.ts`.
  - Zona Tampilan (5/5): `WallpaperManager.tsx` (+ `AppearancePanel.tsx`), `DesktopLayoutStudio.tsx` (+ `DesktopIconsPanel.tsx`), `DockConfigForm.tsx` (+ `DockPanel.tsx`), `StickyNotesManager.tsx`, `LoaderManagerForm.tsx` (+ `LoaderPanel.tsx`).
  - Zona About Me (5/5): `ProfessionalSectionForm.tsx` (+ `ProfilePanel.tsx`), `DesignPhilosophyForm.tsx`, `SoftSkillsSectionForm.tsx` + `HardSkillsManager.tsx` (+ `SkillsPanel.tsx`), `GalleryManager.tsx` (+ `ArchivePanel.tsx`), `AdminExperienceClient.tsx`.
- **Verifikasi Akhir:** `tsc --noEmit` 0 error, `eslint` 0 error (25 file), `vitest` 7 file terkait **100/100 PASS**, `unslop-anything detect` **0 findings**.
