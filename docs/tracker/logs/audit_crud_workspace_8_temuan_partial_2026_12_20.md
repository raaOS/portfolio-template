# Perbaikan 8 Temuan Partial Audit CRUD Workspace (v1.6.16)

- **Tanggal:** 2026-12-20
- **Status:** 🟢 Completed & terverifikasi lokal — `npx tsc --noEmit` 0 error, `npx eslint` 0 error pada 21 file tersentuh, `npm test` **238/239 file / 1.893/1.894 tes PASS** (1 tes `MagazineEditor.test.tsx` timeout 5 dtk saat run penuh karena kontensi CPU; diulang mandiri **6/6 PASS**). **Belum deploy.**
- **Sumber Audit:** `audit_workspace_crud_2026_12_20.md` (temuan partial #1, #9, #19, #22, #24, #33, #37, #38) — ACC owner sudah diberikan.

## Ringkasan Perbaikan per Temuan

### #1 — Cold-Mount `placeholderData` & Fallback Demo Menimpa Data Asli D1
- Menghapus `ADMIN_PLACEHOLDER_DATA` beserta seluruh import JSON fallback (`about.json`, `contact.json`, `experience.json`, `gallery-featured.json`, `hardSkills.json`, `labels.json`, `projects.json`, `sticky-notes.json`, `testimonial.json`) dari `src/app/workspace/lib/adminQueries.ts`.
- Menghapus `placeholderData` demo dari query admin (`useAdminProjects.ts`, `MagazineEditor.tsx`); daftar label memakai default array kosong tanpa `initialData` demo.
- Endpoint admin `GET /api/experience`, `GET /api/hard-skills`, `GET /api/about/philosophy` memakai `throwOnError = true` + `Cache-Control: no-store` untuk request admin; `GET /api/about/philosophy` tidak lagi menyamarkan error D1 sebagai `200 OK` berisi data demo, melainkan `500` jujur (`Gagal memuat data Cara Kerja.`), dan `POST` memanggil `invalidateAboutCache()`.
- `src/app/workspace/projects/page.tsx` tidak lagi menyebut placeholder seed demo.

### #9 — Merge `desktopPreferences` & `dockConfig` Membangkitkan Data Lama
- `mergeDesktopPreferences` (`src/lib/services/aboutService.ts`): `iconPositions` diperlakukan sebagai snapshot penuh — bila `updates.iconPositions !== undefined`, map baru menggantikan map lama (termasuk penghapusan key), bukan digabung.
- `dockConfig` diganti utuh saat `updates.dockConfig !== undefined`; `ContentService` untuk About diberi daftar field yang tidak di-deep-merge dengan `about.json` (`dockConfig`, `desktopPreferences.iconPositions`).

### #19 — Sesi 401 Menyembunyikan Draf / Error Generik
- `src/app/workspace/hooks/useAdminProjects.ts`: konstanta `SESSION_EXPIRED_MESSAGE = 'Sesi login berakhir. Silakan login ulang di tab baru lalu coba lagi.'`; mutation create/update/delete melempar error spesifik saat `401`, reorder membalas error sesi, bulk delete membalas `false` + `showError(SESSION_EXPIRED_MESSAGE)`.

### #22 — Race Condition & Stale Closure `About Me` (Keahlian & Pengalaman)
- `SkillEditor.tsx` & `ExperienceForm.tsx`: prop `onDirtyChange` melaporkan status dirty editor ke parent.
- `HardSkillsManager.tsx` & `AdminExperienceClient.tsx`: memakai `useSaveBar()` (default `warnOnUnload`) + `editorDirtyRef`, konfirmasi `useConfirm` sebelum membuang editan saat pindah baris/tab filter/tambah baru, dan reset dirty sebelum unmount editor setelah simpan sukses.
- `HardSkillsManager.tsx`: pencarian ikon otomatis memakai `AbortController` + guard ID target, dibatalkan/di-reset saat pindah baris, tambah, tutup, atau simpan; `resetIconSearch` membersihkan state.

### #24 — Kebocoran File Orphan R2
- `ProfessionalSectionForm.tsx`: melacak avatar yang diunggah pada sesi ini di `sessionUploadsRef`, membersihkan via `purgeUploadedAvatar()` (`DELETE /api/admin/upload?path=` + CSRF) saat avatar diganti/dihapus/dibuang/unmount/simpan gagal, serta memblokir simpan selama `uploadingAvatar`.
- `GalleryManager.tsx`: melacak URL unggahan sesi di `sessionUploadsRef`, purge kelebihan/terhapus/tidak terpakai saat `persistGallery` sukses/gagal, `inFlightRef` melindungi cleanup unmount, dan `handleUploadedUrls` memakai `stateRef.current` serta mem-purge foto di luar `MAX_GALLERY_PHOTOS`.
- Cleanup effect menyalin `sessionUploads = sessionUploadsRef.current` di dalam body effect agar lolos aturan `react-hooks/exhaustive-deps`.

### #33 — `ExplorerPdfViewer` (Worker PDF.js, Keyboard, Error Jaringan)
- Handler `keydown` dibatasi hanya saat jendela PDF aktif (`viewerRootRef` berada di `[data-window-id]` aktif dan fokus di dalam scope, bukan `body`), sehingga tidak membajak panah keyboard global.
- `loadingTask.destroy()` dipanggil di `finally` & cleanup, blob URL di-revoke, UI error jujur untuk jaringan/404 dengan tombol `Coba Lagi` (`retryKey`), serta tombol Prev/Next dinonaktifkan saat `mode === 'book' && isRenderingMore`.

### #37 — Media Stage & Race Deteksi Dimensi
- `ProjectMediaStage.tsx`: `key={src}` pada `<Media>` untuk cabang video & gambar.
- `MediaStageUrlInput.tsx`: nilai URL di-trim saat blur.
- `MediaImage.tsx`: reset `isLoading`/`hasError` saat `src` berubah melalui sinkronisasi state saat render (`prevSrc`), menghindari set-state di effect.
- `useProjectForm.ts`: deteksi dimensi memakai debounce `dimTimerRef` + sequence guard `dimSeqRef` (cleanup timer), dan `getSubmitData` men-trim cover + comparison.

### #38 — Spam Toast Batch Upload, Batas Video, Nama File Panjang
- `ProjectGalleryManager.tsx`: toast per file digabung menjadi satu ringkasan batch (`uploadedCount`/`failures`/`fallbackCount`); video mentah >200 MB ditolak sebelum FFmpeg (`MAX_GALLERY_RAW_VIDEO_BYTES` di `filterValidGalleryFiles`) dan batas 60 MB pasca-kompresi per video dengan pesan jelas.
- `AdminFileUpload.tsx`: ringkasan batch terpadu untuk kompresi & unggah.
- `useExplorerUploadQueue.ts`: `truncateExplorerName` (maks 200 karakter, ekstensi dipertahankan) + toast batch; `AdminExplorerClient.tsx` tombol unggah `disabled={isUploading}`.

## File Dimodifikasi (Sesi Ini)

- `src/app/workspace/lib/adminQueries.ts`
- `src/app/workspace/hooks/useAdminProjects.ts`
- `src/app/api/about/philosophy/route.ts`
- `src/app/api/about/philosophy/route.test.ts`
- `src/app/workspace/projects/page.tsx`
- `src/components/admin/magazine-editor/MagazineEditor.tsx`
- `src/app/workspace/components/__tests__/ClientAdminLayout.test.tsx` (mock `useConfirm` untuk provider navigation guard)
- `src/lib/services/aboutService.ts`
- `src/app/workspace/content/components/HardSkillsManager.tsx`
- `src/app/workspace/content/components/SkillEditor.tsx`
- `src/app/workspace/content/experience/AdminExperienceClient.tsx`
- `src/app/workspace/content/experience/components/ExperienceForm.tsx`
- `src/app/workspace/content/components/ProfessionalSectionForm.tsx`
- `src/components/admin/GalleryManager.tsx`
- `src/components/os/windows/ExplorerWindow/ExplorerPdfViewer.tsx` (untracked baru)
- `src/components/admin/project-form/ProjectGalleryManager.tsx`
- `src/app/workspace/components/AdminFileUpload.tsx`
- `src/components/admin/project-form/components/ProjectMediaStage.tsx`
- `src/components/admin/project-form/components/MediaStageUrlInput.tsx`
- `src/components/shared/components/MediaImage.tsx`
- `src/hooks/useProjectForm.ts`
- `src/lib/constants.ts` (bump `APP_VERSION` → `1.6.16`)
- `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md`

## Catatan Handoff
- Tes `MagazineEditor.test.tsx` terbukti flaky saat run penuh paralel (timeout 5 dtk karena kontensi CPU, sama seperti catatan sesi sebelumnya); selalu verifikasi ulang mandiri bila gagal di run penuh.
- Working tree utama memang sudah berisi perubahan uncommitted dari batch sebelumnya; jangan mengubah file di luar cakupan tanpa izin owner.
- Belum ada deploy.
