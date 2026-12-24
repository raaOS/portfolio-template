# Fitur: Popup Pilihan Kompresi Gambar & Video + Rombak UI Upload Workspace (v1.6.14)

- **Tanggal:** 2026-12-19
- **Status:** 🟢 Completed & terverifikasi lokal + lolos review adversarial + audit ulang (`tsc` 0 error, `eslint src` 0 error, `vitest` **237/237 file / 1.872/1.872 tes PASS**)
- **Catatan Deploy:** Belum deploy (perubahan lokal).

## Ringkasan Perubahan

1. **Preset Kompresi Terpusat (`src/lib/media/compressionPresets.ts`):**
   - Menyatukan definisi preset `low` (`veryfast`), `medium` (`fast`, rekomendasi), `high` (`medium`), dan `original` untuk konteks `default` maupun `wallpaper`.
   - Mendeteksi otomatis berkas yang tidak bisa dikompres (SVG, GIF animasi, ICNS, audio, PDF) serta kasus ketika opsi `original` harus dinonaktifkan (`.mov` / non-MP4/WebM, video FormData > 60 MB, atau mode trim).
2. **Kompresor Gambar Browser (`src/lib/media/clientImageCompress.ts`):**
   - Menggunakan Canvas API bawaan browser (0 dependency baru) untuk resize proporsional + konversi WebP.
   - Tidak pernah memperbesar ukuran file, membersihkan backing store canvas (`width = 0; height = 0`) & `ImageBitmap.close()` di `finally`.
3. **Popup Minimal Brutalism (`src/components/admin/CompressionPresetDialog.tsx`):**
   - Berbasis native `<dialog>` di `ClientAdminLayout.tsx`; upload baru dimulai setelah user memilih preset dan klik **Mulai Unggah**.
   - Navigasi panah keyboard memindahkan fokus secara benar, `Esc` ditahan di fase capture agar tidak menutup modal induk (`MediaPickerModal` / `IconPickerModal`), dan fallback aman untuk unit test terisolasi.
4. **Integrasi ke Seluruh Jalur Unggah Workspace:**
   - `AdminFileUpload.tsx` (Sampul/Media Proyek, ChatEditor, IconPickerModal) + serialisasi FFmpeg multi-video
   - `WallpaperManager.tsx` & `BackgroundUploadContext.tsx` (kompresi gambar + video wallpaper; menyertakan `type: 'image' | 'video'` agar wallpaper gambar muncul di `MediaPickerModal`)
   - `useExplorerUploadQueue.ts` (snapshot `targetParentId`, penghitung batch aktif, peringatan fallback FFmpeg)
   - `ProfessionalSectionForm.tsx`, `HeroVideosPanel.tsx`, `MediaPickerModal.tsx`, `ProjectGalleryManager.tsx`
5. **Rombak Tampilan Upload & Wallpaper (Minimal Brutalism):**
   - Merombak `WallpaperManager.tsx`, `WallpaperCard.tsx`, `UploadDropzone.tsx`, `UploadProgress.tsx`, `AdminFileUpload.tsx`, dan `UploadsPopout.tsx` ke palet Minimal Brutalism terkunci (flat tanpa shadow/glow ungu, border `#0D0D10`, `#1E45FB`, `#CDF22B`).
   - Memindahkan `<input type="file">` keluar dari `<button>` agar valid HTML5 & mencegah double-click bubbling.
6. **Hardening Review Adversarial & Audit Ulang (Putaran 2):**
   - Memperbaiki temuan fatal & penting dari review adversarial terpisah (`useFFmpeg` cleanup Worker/BlobURL/MEMFS + guard `keepOriginalIfLarger` + `loadingPromiseRef`, pembatalan keras jika trim gagal agar video mentah tidak bocor, kunci upload paralel + toast error di `ProjectGalleryManager`, tolak berkas 0-byte, guard modal tertutup di `MediaPickerModal`, fix spasi rename di `WallpaperCard`, dan keyboard save slider blur di `WallpaperManager`).
   - **Perbaikan Audit Ulang (Putaran 2):**
     1. Sinkronisasi `APP_VERSION = '1.6.14'` di `src/lib/constants.ts` (sebelumnya `constants.test.ts` gagal karena `CHANGELOG.md` diperbarui setelah `vitest` selesai).
     2. Menghapus pengecualian `autoUpload !== false` pada cek ukuran 60 MB video + menambah cek 30 MB gambar di `AdminFileUpload.tsx` & menonaktifkan opsi `Asli` untuk gambar > 30 MB / HEIC (`CompressionPresetDialog.tsx`), sehingga Cover Proyek deferred tidak gagal 413 saat tombol Simpan diklik.
     3. Melindungi **APNG** (`acTL` sebelum `IDAT`) dan **Animated WebP** (`VP8X` bit `0x02`) secara biner di `clientImageCompress.ts` agar animasinya tidak pernah terpotong jadi statis 1 frame, serta melempar pesan jujur untuk foto HEIC/HEIF di browser non-Safari (`clientImageCompress.ts` & `WallpaperManager.tsx`).
     4. Menjaga transparansi alpha PNG/WebP pada `src/utils/cropImage.ts` (tidak lagi memaksa JPEG berlatar hitam) serta menambahkan `type="button"` + `stopPropagation()` + Minimal Brutalism pada `ImageCropper.tsx` dan `VideoTrimmer.tsx` agar klik di dalam React Portal tidak memicu submit `ProjectForm` secara tidak sengaja.
     5. Membaca token CSRF segar via `getWritableCsrfToken(csrfToken)` di `useStorageUpload.ts`, menambahkan `onCancel` pada `<dialog>` untuk CloseWatcher Chromium, serta mengubah animasi `UploadProgress.tsx` ke GPU `transform: scaleX(...)`.

## Daftar File Dimodifikasi / Ditambahkan

- `src/lib/constants.ts`
- `src/lib/media/compressionPresets.ts` (baru)
- `src/lib/media/compressionPresets.test.ts` (baru)
- `src/lib/media/clientImageCompress.ts` (baru)
- `src/lib/media/clientImageCompress.test.ts` (baru)
- `src/components/admin/CompressionPresetDialog.tsx` (baru)
- `src/components/admin/CompressionPresetDialog.test.tsx` (baru)
- `src/components/admin/ImageCropper.tsx`
- `src/components/admin/VideoTrimmer.tsx`
- `src/utils/cropImage.ts`
- `src/app/workspace/components/ClientAdminLayout.tsx`
- `src/app/workspace/components/file-upload/hooks/useFFmpeg.ts`
- `src/app/workspace/components/file-upload/hooks/useStorageUpload.ts`
- `src/app/workspace/components/AdminFileUpload.tsx`
- `src/app/workspace/components/file-upload/components/UploadDropzone.tsx`
- `src/app/workspace/components/file-upload/components/UploadProgress.tsx`
- `src/contexts/BackgroundUploadContext.tsx`
- `src/app/workspace/projects/explorer/hooks/useExplorerUploadQueue.ts`
- `src/app/workspace/content/components/ProfessionalSectionForm.tsx`
- `src/app/workspace/desktop/panels/HeroVideosPanel.tsx`
- `src/components/admin/magazine-editor/MediaPickerModal.tsx`
- `src/components/admin/project-form/ProjectGalleryManager.tsx`
- `src/app/workspace/system/components/WallpaperManager.tsx`
- `src/app/workspace/system/components/WallpaperCard.tsx`
- `src/app/workspace/desktop/status-popouts/UploadsPopout.tsx`
- `CHANGELOG.md`

## Bukti Verifikasi

- `npx tsc --noEmit -p tsconfig.json` → **0 error**
- `npx eslint src` → **0 error**
- `npx vitest run` → **237/237 test files PASS, 1.872/1.872 tests PASS**
- Review adversarial terpisah (subagent konteks baru) → temuan fatal & penting diverifikasi dan diperbaiki beserta tes regresi.
