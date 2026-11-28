# Video Hero 3 Template + Fix Escape Modal Spatial Gallery (v1.3.98, 2026-11-27)

## Bagian 1 — Rekaman Video Hero 3 Template

### Tujuan

Mengganti `hero-os-desktop.mp4` yang isinya rekaman Spatial Gallery, dan mengisi slot
`infinite-canvas` + `spatial-gallery` yang belum punya video. Syarat owner: rekaman harus
memperlihatkan **interaksi nyata** — klik untuk membuka dan drag — bukan sekadar gerakan kursor.

### Metode

Playwright Chromium headless, viewport 1440×900, `recordVideo` 1440×900. Dev server lokal.
Overlay dev Next.js (`nextjs-portal`) disembunyikan; kursor palsu + ripple klik disuntikkan
supaya interaksi terlihat (Playwright tidak merekam kursor asli).

**Temuan performa (penting untuk sesi berikutnya):** headless Chromium default memakai
SwiftShader (3 fps; satu drag 12 langkah = 18 detik). Dengan
`args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']` renderer menjadi
NVIDIA RTX 5050, 60 fps, drag 12 langkah = 0,47 detik. Tanpa flag ini rekaman Spatial
sebelumnya sempat 2 menit dan tidak terpakai.

Urutan aksi per template:

| Template | Aksi yang direkam |
|---|---|
| OS Desktop | klik ikon proyek "Politik Pop Digital" → jendela 900×620 terbuka → drag titlebar kiri-bawah → drag balik kanan-atas → klik tutup |
| Infinite Canvas | (di luar klip) zoom-out 6× ke 25% → drag background (pan) → klik kartu → panel detail terbuka → klik tutup |
| Spatial Gallery | klik poster (dideteksi via warna, karena poster adalah mesh 3D tanpa DOM) → modal detail → klik ✕ → drag putar galeri kiri → drag balik kanan |

Poster Video Hero otomatis = frame pertama klip, jadi klip sengaja dimulai setelah
loading/zoom dan sebelum aksi pertama.

### Hasil

Semua di `scratch/hero-videos/` (gitignored):

| File | Durasi | Ukuran | Catatan |
|---|---|---|---|
| `os-desktop.mp4` | 9,53 s | 2,76 MB | profil panel final |
| `infinite-canvas.mp4` | 7,70 s | 0,62 MB | profil panel final |
| `spatial-gallery.mp4` | 12,98 s | 2,36 MB | profil panel final |
| `source-os-desktop.mp4` | 9,56 s | 6,19 MB | CRF 18, 1440×900 — **input panel** |
| `source-infinite-canvas.mp4` | 7,69 s | 1,35 MB | CRF 18, 1440×900 — **input panel** |
| `source-spatial-gallery.mp4` | 13,00 s | 5,82 MB | CRF 18, 1440×900 — **input panel** |

Profil final = persis `PROFILE_PRESETS.standard` di `useFFmpeg.ts`: H.264 High,
1152×720 (8:5, sama dengan cover 1280×800), 60 fps, CRF 24, maxrate 3M, bufsize 6M,
GOP/keyint 60, `-an`, `+faststart` (`moov` di byte 36).

**Status: menunggu upload owner lewat panel Video Hero** (`/admin` → Video Hero).
Pakai file `source-*.mp4` agar panel melakukan satu kali kompresi + poster otomatis;
jangan upload `*.mp4` final karena akan dikompresi dua kali. Pratinjau:
`scratch/hero-preview.html` (3 video autoplay + poster).

### Temuan bug saat merekam (sudah diperbaiki di v1.3.98)

Escape tidak menutup modal project Spatial Gallery. Penyebab: guard di
`SpatialProjectModal` memakai `document.querySelector('[class*="z-[100000]"]')`, dan
skip-link global di `src/app/layout.tsx:118` selalu ada dengan kelas
`focus:z-[100000]` — selector substring cocok, handler selalu `return` lebih awal.
Klik ✕ tetap bekerja, jadi bug hanya di jalur keyboard.

## Bagian 2 — Fix Escape Modal Spatial Gallery

| File | Perubahan |
|---|---|
| `src/components/ui/LightboxGallery.tsx` | root lightbox diberi `data-lightbox-root=""` (penanda stabil) |
| `src/components/templates/spatial-gallery/SpatialProjectModal.tsx` | guard diganti `document.querySelector('[data-lightbox-root]')`; komentar menjelaskan kenapa selector kelas z-index dilarang |
| `src/components/templates/spatial-gallery/__tests__/SpatialProjectModal.test.tsx` | **baru** — 4 test: Esc menutup, Esc diabaikan saat lightbox terbuka, skip-link `z-[100000]` tidak menghalangi, tombol Tutup memanggil `onClose` |
| `src/lib/constants.ts` | `APP_VERSION` 1.3.97 → **1.3.98** |
| `CHANGELOG.md` | entri `[1.3.98]` |
| `docs/tracker/INDEX_TRACKER.md` | entri #198 |
| `docs/tracker/logs/hero_video_3_template_dan_escape_modal_2026_11_27.md` | file ini |

Perilaku lightbox tidak berubah: selama lightbox ter-mount (termasuk animasi exit
200 ms) Escape tetap hanya menutup lightbox; Escape berikutnya menutup panel.

## Verifikasi

- `npx tsc --noEmit` → 0 error.
- `npx eslint src` → bersih.
- `npx vitest run src/components/templates/spatial-gallery/__tests__/SpatialProjectModal.test.tsx`
  → **4/4 PASS**.
- `npx vitest run` (penuh) → **159 file / 1.382 test PASS**.
- Rekaman: frame awal/tengah/akhir tiap klip diperiksa manual (klik + drag terlihat,
  modal terbuka/tertutup, kembali ke tampilan awal untuk loop).
- `ffmpeg -i` tiap file final: 1152×720, 60 fps, H.264, tanpa audio, `moov` sebelum `mdat`.

## Belum selesai / langkah berikutnya

1. Owner upload `source-*.mp4` lewat panel Video Hero (R2 + D1 berubah — butuh aksi owner).
2. Setelah upload: verifikasi hero memutar video yang benar + poster otomatis muncul.
3. Deploy hanya atas perintah owner (produksi masih v1.3.96; v1.3.97 + v1.3.98 belum deploy).
