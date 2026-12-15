# Infinite Canvas — Rotasi Bebas Kartu Karya (Mode Admin) (v1.4.7)

**Tanggal:** 2026-12-13
**Status:** ✅ Selesai & terverifikasi — `tsc` 0, `eslint src` 0, **175 file / 1464 test PASS**; uji browser mode admin berhasil. **Belum commit, belum deploy.**

## Permintaan owner

> "mode admin dan mode visitor itu ada juga, jadi di mode admin bisa atur posisi kartu karya bebas… aku pengen bisa atur bebas dan bisa atur rotasinya juga jadi tidak tegak tapi bisa dimiringkan kartu karyanya"

Sebelumnya drag posisi sudah ada, tetapi rotasi hanya berasal dari formasi default (`±1.5°–2.5°`) dan tidak bisa diubah. Sekarang rotasi bebas di mode admin dan ikut tersimpan.

## Perubahan

### Data
- `src/types/about.ts` — `DesktopIconPosition.rotate?: number` (opsional, backward compatible). Tidak ada tabel/endpoint/skema D1 baru; tetap memakai `about.desktopPreferences.iconPositions` dengan key `canvas-<projectId>`.

### Kartu (`CanvasProject.tsx`)
- Prop baru `currentRotate` + `onRotateChange(id, deg)`.
- **Gagang rotasi** di pojok kiri-atas kartu (hanya `isAdminMode`): drag mengelilingi pusat kartu memakai `atan2`, normalisasi `[-180, 180]`, bulat 1°, **Shift = snap 15°**.
- `stopPropagation` pada pointer/click agar tidak memicu drag posisi, pan kanvas, atau buka detail.
- **Keyboard:** elemen `role="slider"` + `aria-valuenow/min/max/valuetext`; `ArrowLeft/Right` ±5° (Shift ±15°), `Home` = 0°.
- Badge derajat tampil selama memutar.

### Renderer (`InfiniteCanvasRenderer.tsx`)
- `handleRotationChange` memperbarui state, menandai belum disimpan, dan menulis cache lokal `{x, y, rotate}`.
- Init membaca `rotate` dari cache lokal / D1 (validasi angka), fallback ke rotasi default per posisi.
- `handleSavePositions` menyertakan `rotate`; Reset mengembalikan rotasi default.
- `handlePositionChange` mempertahankan rotasi yang sedang aktif.

### Admin bar
- Teks bantuan: "Tarik kartu = posisi · gagang ↻ = rotasi" + `whitespace-nowrap` agar tidak terlipat.

### Test
- Baru: admin fokus slider → `ArrowRight` → Simpan → payload PUT berisi `rotate` (default −2° → 3°).
- Baru: mode visitor tidak merender slider.

## Bukti browser (Playwright, sesi admin disimulasikan via route)

- Gagang rotasi tampil di semua kartu yang terlihat; visitor tidak.
- Drag gagang kartu: `aria-valuenow` 2 → **−27**; `transform` kartu berubah menjadi rotasi −27°.
- Klik **Simpan Posisi**: payload berisi `{ x: -300, y: 540, rotate: -27 }`; 0 console/page error.

## Catatan

- Kartu yang gagangnya berada di luar viewport (mis. kartu paling atas saat zoom awal) perlu di-pan/zoom dulu untuk diputar — perilaku wajar canvas.
- Mini-map hanya memetakan posisi, bukan rotasi.
- Deploy menunggu izin owner; kandidat berikutnya tetap `spatial-gallery` (belum dimulai).
