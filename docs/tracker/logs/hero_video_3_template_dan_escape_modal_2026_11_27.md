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
- Commit kode + dokumen: `2d7efd0` (`fix(spatial): Escape kembali menutup modal project (v1.3.98)`).

## Bagian 3 — Upload Produksi (2026-11-28)

Owner meminta AI yang mengunggah (bukan lewat panel manual). Kredensial admin
diambil dari `UPLOAD SEMENTARA/videohero.md` (staging owner). Folder itu kini
masuk `.gitignore` agar kredensial plaintext tidak pernah ter-commit.

### Metode

Endpoint admin resmi yang sama dengan panel — tanpa UI, tanpa kompresi ulang:

1. `POST /api/auth/login` → cookie `site_user_token` + `csrf_token`.
2. `POST /api/admin/upload?folder=assets/hero-videos&filename=hero-<slot>`
   untuk video, lalu `...-poster` untuk poster.
3. `PUT /api/admin/hero-videos` `{ slug, url, posterUrl }` per slot.

File yang diunggah = **file final** (`os-desktop.mp4`, `infinite-canvas.mp4`,
`spatial-gallery.mp4` di `UPLOAD SEMENTARA/`), bukan `source-*`. Alasannya:
jalur API tidak menjalankan FFmpeg, jadi byte tersimpan apa adanya — dan file
final itu **sudah** merupakan output profil panel (1152×720, 60 fps, CRF 24,
GOP 60, `+faststart`). Tidak ada kompresi kedua. SHA-256 ketiga file identik
dengan salinan di `scratch/hero-videos/`.

Poster = `scratch/hero-videos/poster-*.jpg` (frame pertama tiap video final,
dibuat saat rekaman).

### Bukti

- **R2 (6 objek):** HTTP 200, content-type sesuai (`video/mp4` / `image/jpeg`),
  ukuran byte + **SHA-256 sama persis** dengan file lokal:
  os-desktop 2.758.311 B, infinite-canvas 622.305 B, spatial-gallery 2.362.310 B;
  poster 158.996 / 41.579 / 81.802 B.
- **D1 `platform_settings.hero_preview_videos`:** 3 video + 3 poster tersimpan,
  `updatedAt = 2026-11-28T02:58:57.912Z`. GET admin mengembalikan 3 + 3 URL
  dengan `?v=` anti-cache.
- **HTML beranda produksi:** memuat keenam nama file
  (`hero-<slot>.mp4` + `hero-<slot>-poster.jpg`) — polling ISR berhasil pada
  percobaan ke-4 (±45 dtk).
- **Browser produksi** (Chromium headless 1440×900, GPU):
  ketiga video dimuat `206` dengan `content-length` penuh, ketiga poster `200`;
  `document.querySelectorAll('video')` = 3, semuanya `paused: false`,
  `readyState: 4`, `currentTime` maju; dua screenshot 4,5 dtk terpisah
  menunjukkan frame lembaran berubah (video benar-benar diputar).
  Satu-satunya console error = `429` dari resource non-hero (analytics),
  bukan aset hero.
- **Tes Escape di browser lokal** (fix v1.3.98): skip-link
  `focus:z-[100000]` terdeteksi ada, modal project berhasil dibuka lewat klik
  poster, lalu `Escape` → jumlah modal `0`; screenshot sebelum/sesudah
  tersimpan di `scratch/hero-verify/`. Tanpa console error.

## Bagian 4 — Deploy Produksi (2026-11-28)

- `npm run deploy` **exit 0**: pre-deploy lulus (TypeScript 0 error, ESLint bersih,
  vitest **159 file / 1.382 test PASS**, Workers compat audit 0 blocker), lalu
  OpenNext build + wrangler deploy.
- Worker `portfolio-os-template`, Version ID
  `cd290af1-39ea-4147-a83e-926b048317d6`; 15 aset statis baru ter-upload
  (termasuk cover `landing/*.webp` v1.3.97).
- `/api/health` produksi → `version: "1.3.98"`, `database: connected`.
- Push GitHub: `18503e2..59b5fc0` (11 commit tertunda), pre-push audit/tsc/eslint lulus.
- `UPLOAD SEMENTARA/` sudah dihapus dari mesin owner; tidak pernah masuk commit
  (gitignored), terverifikasi lewat `git log --all -- "UPLOAD SEMENTARA"` = kosong.

### Verifikasi produksi pasca-deploy (browser, Chromium 1440×900 + GPU)

| Skenario | Hasil terukur |
|---|---|
| Hero idle | 3 video hero `paused: false` (t 3,6–3,8 dtk), kanvas `visible` |
| Klik lembaran → demo live | `body.mag-live-active` aktif, `.mag-stage canvas` `visibility: hidden`, ketiga video `paused: true`, iframe `/preview/spatial-gallery` |
| Selama live +1,5 dtk | kondisi sama — tidak ada koridor/video di belakang overlay (screenshot `prod-live-open.png`) |
| Escape saat live | kelas live dilepas, kanvas `visible`, ketiga video resume (t 4,6–4,8 dtk) |
| Spatial Gallery: klik poster → modal → Escape | modal terbuka, skip-link `z-[100000]` ada, Escape → jumlah modal `0` (screenshot sebelum/sesudah) |
| Console error | **0** di kedua halaman |

## Status akhir

Selesai dan ter-deploy. Tidak ada langkah tersisa. Kalau kelak rekaman hero
diganti lagi, ulangi Bagian 1 (rekam) + Bagian 3 (upload) — panel Video Hero
manual maupun endpoint admin menghasilkan data yang sama.

