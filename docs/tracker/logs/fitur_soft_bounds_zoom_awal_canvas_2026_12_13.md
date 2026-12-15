# Infinite Canvas — Soft Bounds + Zoom Awal (v1.4.8)

**Tanggal:** 2026-12-13
**Status:** ✅ Selesai & terverifikasi — `tsc` 0, `eslint src` 0, **177 file / 1474 test PASS**, uji browser mode admin sukses. **Belum commit, belum deploy.**

## Permintaan owner

> "opsi 1 [soft bounds], tapi kasih tambahan pengaturan saat mode admin aku bisa atur berapa persen zoom default/awalnya… angka 85% itu yang bisa diatur."

## Perubahan

### Soft bounds
- Baru `src/components/templates/infinite-canvas/canvasBounds.ts`:
  - `CANVAS_WORLD_BOUNDS = ±1200 × ±1000` untuk posisi kartu.
  - `clampCanvasPosition`, `clampCameraOffset`, `normalizeDefaultZoom`, konstanta zoom.
- `hooks/useCanvasControls.ts`:
  - opsi `bounds`, clamp pada drag kamera, `panTo`, wheel, zoom in/out.
  - fungsi baru `setCameraZoom(z)`.
- `InfiniteCanvasRenderer.tsx`:
  - posisi kartu saat drag di-clamp; posisi tersimpan (D1/cache) di-clamp saat init.
  - **batas kamera** dihitung dari sebaran kartu + margin 160 px (bukan seluruh dunia) sehingga pengunjung tidak berhenti di ruang kosong.
- `CanvasMiniMap.tsx`: memakai `CANVAS_WORLD_BOUNDS` tetap, bukan batas yang dihitung dari posisi.

### Zoom awal admin
- `src/types/about.ts`: `InfiniteCanvasConfig { initialZoom?: number }` di `AboutData`/`UpdateAboutData`.
- `src/lib/validations/adminCrud.ts`: schema `infiniteCanvasConfig` (0.3–2.0) + **`rotate`** di `desktopIconPositionSchema`.
- `src/lib/services/aboutService.ts`: merge eksplisit `infiniteCanvasConfig` (tanpa ini update akan diabaikan).
- `CanvasAdminBar.tsx`: kontrol `[−] 85% [+]` (`role="group"`, aria-label per tombol, disabled di 40%/150%).
- Renderer: state `defaultZoom` dari D1 → `normalizeDefaultZoom`; perubahan admin langsung `setCameraZoom`; reset kamera memakai nilai terbaru; payload **Simpan Posisi** menyertakan `infiniteCanvasConfig.initialZoom` (dibulatkan 3 desimal).
- Preview publik (`ignoreSavedPositions`) tetap membaca zoom awal; hanya posisi yang diabaikan.

### Bug yang ikut diperbaiki
1. **Schema menolak `rotate`** — `desktopIconPositionSchema` `.strict()` belum punya field ini, sehingga simpan rotasi v1.4.7 berisiko 400 di API asli.
2. **Cache lokal tidak pernah terbaca** — ditulis dengan key `project-1`, dibaca `canvas-project-1`; kini key konsisten `canvas-<id>`.

### Bingkai foto + tempelan fisik
- `CanvasProject.tsx`: kartu kini bingkai putih (`bg-white`, **sudut tajam tanpa radius**) dengan padding 10 px dan area bawah lebih tebal; jendela foto rasio asli (juga tanpa radius); detail judul + tipe + tahun di dalam bingkai; caption luar dihapus.
- Baru `components/CardAttachment.tsx`: paperclip (SVG metal), tape (strip semi-transparan + clip-path), pin (kepala + jarum). Semua `aria-hidden` + `pointer-events-none`.
- Baru `canvasAttachments.ts`: `autoAttachment(projectId, previous)` (hash stabil + anti-tetangga-sama), `cycleAttachment`, `attachmentSide`, label.
- `InfiniteCanvasRenderer.tsx`: gaya efektif = override admin atau otomatis; tombol siklus per kartu di mode admin (**auto → paperclip → tape → pin → none → auto**); kartu baru otomatis dapat gaya sendiri; override disimpan di `canvas-<id>` → `attachment`.
- `types/about.ts` + `lib/validations/adminCrud.ts`: `CardAttachmentStyle` + field `attachment` (`.strict()` schema ikut diperbarui).
- Test baru: bingkai putih + detail di dalam, 3 gaya otomatis campur & tidak kembar bersebelahan, override tersimpan di payload, tombol hanya di admin, schema menerima/menolak attachment.

### Formasi kartu acak (tidak melingkar)
- File baru `src/components/templates/infinite-canvas/canvasLayout.ts`:
  - `createScatteredLayout(count, seed)` — PRNG mulberry32 deterministik, distribusi triangular, jarak anti-tabrakan 335×470 px, area centerpiece (|x|<380 & |y|<300) dan dock bawah-tengah (|x|<320 & y>330) dikosongkan.
  - Rotasi acak 4°–12° per kartu; seed kanonis `1`.
  - Retry seed otomatis + fallback statis jika seluruh percobaan gagal.
- `InfiniteCanvasRenderer.tsx`: `SCATTERED_PROJECT_POSITIONS` (cincin 4 arah) dihapus, diganti `CANONICAL_LAYOUT`; tombol **Acak** di admin bar (`Shuffle`) mengocok ulang posisi+rotasi dengan seed baru, belum tersimpan sampai **Simpan Posisi**.
- `CanvasAdminBar.tsx`: prop `onRandomizeLayout` + tombol "Acak" (aria-label "Acak posisi dan rotasi kartu").
- Test baru `__tests__/canvasLayout.test.ts`: deterministik, dalam bounds, tidak menutup centerpiece/dock, tanpa tabrakan, rotasi bervariasi. Test renderer baru: tombol Acak mengubah formasi & menandai belum disimpan.

## Test
- Baru `src/lib/validations/__tests__/aboutSchema.test.ts` (5): `rotate` diterima, attachment valid/tidak valid, `initialZoom` valid/di luar rentang.
- Baru `src/components/templates/infinite-canvas/__tests__/canvasLayout.test.ts` (3): determinisme, bounds/area terlarang, anti-tabrakan + variasi rotasi.
- Renderer (8 baru): zoom awal dari config (60%), kontrol admin 85%→90% + payload, clamp posisi liar (3400 → 1200), tombol Acak, bingkai putih + detail, tempelan otomatis campur & unik bersebelahan, override tersimpan, tombol tempelan hanya admin.
- Total suite: **177 file / 1480 test PASS**.

## Bukti browser (sesi admin disimulasikan)
- Sebaran kanonis baru terlihat acak & asimetris (bukan cincin): 10 kartu tersebar, rotasi 4°–11°, beberapa mengintip di tepi.
- Label awal **85%** → klik `+` dua kali → **95%**; pill kamera ikut **95%**.
- Drag kanvas ke luar batas → transform berhenti di `translate(855px, 741px) scale(0.95)` (batas kamera konten ± margin).
- Simpan → payload `infiniteCanvasConfig: { initialZoom: 0.95 }`; 0 console/page error.
- Tombol **Acak** mengubah formasi (contoh kartu pertama: `(-363,305) rotate 6.2°` → `(71,-539) rotate 5.6°`) dan menandai `Simpan Posisi *`.
- Bingkai foto putih terukur `rgb(255,255,255)` (228×375 px pada kartu pertama); tempelan otomatis campur `paperclip`, `pin`, `tape` dan tidak ada dua kartu bersebelahan bergaya sama.
- Override admin: `Ganti tempelan (otomatis)` → dua klik → `Ganti tempelan (Tape)`; payload simpan berisi `attachment: "tape"`; 0 console/page error.
- Catatan mobile: pada 390 px, sebaran acak di zoom 85% menyisakan ruang luas (hanya beberapa kartu terlihat). Kandidat perbaikan berikutnya: zoom awal khusus mobile atau kerapatan layout responsif.

## Catatan
- Deploy menunggu izin owner.
- `spatial-gallery`/`leafthrough` tetap belum disentuh.
