# Hero: Black Flash Saat Muat, Cache Media, dan Glitch 1 Frame Live (v1.3.99, 2026-12-01)

## Laporan Owner

> "pastikan situs produksi v1.3.98 bebas bug kode dan bug visual (glitch, flicker, kedip) lewat pengamatan nyata, bukan berpatokan pada hasil skrip tes."

Audit produksi `https://makeitbetter.my.id` (Chromium, 1440×900, tablet, mobile 390×844, reduced-motion; 0 console error) menemukan tiga cacat visual yang tidak tertangkap unit test:

1. **Lembaran hitam pekat saat halaman dimuat** — 26% area viewport hitam murni `(0,0,0)` dari frame pertama kanvas sampai video punya data.
2. **Media yang di-upload ulang tidak sampai ke pengunjung lama** — D1 menyimpan `?v=<timestamp>`, tetapi request nyata membuang query; proxy `/r2/` membalas `max-age=31536000, immutable`.
3. **Tepat 1 frame navbar tampil di atas demo live** — probe rAF: t=8716 ms iframe 1152px + navbar opacity 1 + `mag-live-active` belum ada; t=8726 ms sudah 0.

## Diagnosis (rekaman produksi v1.3.98)

| Temuan | Bukti terukur |
|---|---|
| Black flash | `scratch/audit-prod/boot/b-00..05.png`: **26,91–26,93%** piksel hitam murni; durasi 0,97–1,5 dtk (run cepat), >3 dtk (run dingin, `report2.json`). |
| Penyebab | `.mp4` diblokir → poster tampil tanpa hitam (`scratch/audit-prod/k-blocked-mp4.png`). Artinya lapisan `VideoTexture` kosong (fragment opaque, alpha 1) menutupi poster atlas. |
| Poster terlambat | Request poster baru mulai saat kanvas mount (2.954 ms) dan selesai 3.199/4.115/4.355 ms → atlas baru siap ±1,4 dtk setelah kanvas, sehingga sempat muncul abu placeholder `#2E2E30`. |
| Cache | Request media produksi tanpa query; D1 `?v=2026-11-28T02%3A58%3A57.912Z`; route R2 `immutable` 1 tahun. |
| Glitch 1 frame | `scratch/audit-prod/live/` + `scratch/audit-live-raf.mjs`; `useEffect` memasang `mag-live-active` setelah paint. |

## Perbaikan

| File | Perubahan |
|---|---|
| `src/components/landing/magazine/MagazineScene.ts` | `videoAlive` (Set sticky per URL) + guard `readyState >= 2` di `updateVideos`; mesh video baru `visible` setelah punya frame. `videoAlive.clear()` di `tearDownVideos`. |
| `src/app/page.tsx` | `preload()` dari `react-dom` untuk 3 poster hero, URL dinormalkan `sameOriginMediaUrl` (termasuk `?v=`), `fetchPriority: 'high'`. |
| `src/components/landing/magazine/magazineConfig.ts` | `sameOriginMediaUrl` mempertahankan query `?v=` (key R2 tetap tanpa query). |
| `src/components/landing/MagazineShowcase.tsx` | `useIsomorphicLayoutEffect` untuk class `mag-live-active` (SSR tetap `useEffect`). |
| `src/components/landing/__tests__/magazine-showcase.test.tsx` | 2 ekspektasi `?v=` diperbarui (query dipertahankan). |
| `src/lib/constants.ts` | `APP_VERSION` 1.3.98 → **1.3.99** |
| `CHANGELOG.md` | entri `[1.3.99]` |
| `docs/tracker/INDEX_TRACKER.md` | entri #199 |
| `docs/tracker/logs/fix_hero_black_flash_preload_cache_2026_12_01.md` | file ini |

Tidak ada perubahan route, API, D1, atau R2. Tidak ada data yang diubah.

## Verifikasi

**Gate:** `tsc --noEmit` 0 error; `eslint` bersih pada 5 file berubah; `vitest` penuh **159 file / 1.382 test PASS**.

**Build produksi lokal (`npm run build` → `next start` port 3100):**

- HTML `.next/server/app/index.html` memuat **tepat 3** `<link rel="preload" ... as="image">` poster (tanpa duplikat). Percobaan pertama dengan `<link>` JSX menghasilkan 6 tag (flight + host); karena itu diganti `preload()`.
- Request poster mulai **364/375/377 ms** (sebelumnya 2.954 ms) dan selesai 5.107/5.170/5.477 ms; kanvas mount 5.418 ms → atlas sudah siap saat frame pertama.
- Tiap poster **1 request** (initiator `link`, `transferSize` 159.296 / 41.879 / 82.102 byte) — preload dipakai ulang atlas, tidak unduh dua kali.
- Semua request media membawa `?v=2026-11-28T02%3A58%3A57.912Z`.

**Piksel (metode sama dengan baseline produksi):**

| Frame (dari kanvas mount) | Hitam murni | Abu `#2E2E30` |
|---|---|---|
| 0 ms | **2,14%** | 0,55% |
| 150 ms | 2,12% | 0,53% |
| 300 ms | 2,12% | 0,52% |
| 500–2000 ms | 2,16–2,86% | 0,27–0,42% |
| **Produksi v1.3.98 (baseline)** | **26,91%** | 0,49% |

Screenshot `scratch/audit-local/boot-0000.png` menampilkan poster di semua lembaran; baseline `scratch/audit-prod/boot/b-00.png` menampilkan 11 lembaran hitam.

**Mobile 390×844 (DPR 2, `scratch/audit-local-mobile.mjs`):** hitam murni **2,20–2,54%** pada 300/700/1200 ms, poster tampil sejak frame pertama (`scratch/audit-local/mobile/m-0300.png`); tidak ada lembaran hitam.

**Jaringan lambat (3 request `.mp4` ditunda 6 dtk, `scratch/audit-local-slow-video.mjs`):**

- 0–6,5 dtk `readyState 0/0/0`, lembaran tetap menampilkan poster; hitam murni 1,54–2,12%.
- Setelah tunda berakhir `readyState 4/4/0`, hitam tetap ~1,95%; tidak ada lembaran hitam saat video menyusul.

**Demo live (`scratch/audit-local-fix.mjs`):**

- `flashFrames = 0` — tidak ada frame dengan iframe >100 px + navbar opacity 1 (baseline v1.3.98: tepat 1 frame).
- Klik lembaran → overlay live terbuka, `body.mag-live-active` aktif pada commit yang sama.

## Catatan / Pekerjaan yang Sengaja Ditunda

Temuan audit lain **tidak diubah** karena menunggu keputusan owner:

- Geometri demo live di HP 390×844: frame 312×195, header 312×38, grup tombol 44 px (meluber 6 px), 5 label kontrol 2 baris.
- Seam loop video: spatial-gallery 21,54%, infinite-canvas 5,3%, os-desktop 4,8% (perlu re-encode + izin upload R2).
- Poster dibuang saat iframe `onLoad` padahal demo masih menampilkan loader sendiri di atas hitam.

## Verifikasi Produksi (setelah deploy)

- `/api/health`: `version: "1.3.99"`, `status: "ok"`, `database: "connected"`, Worker Version ID `441bcae6-5579-476c-a280-aeb1e51cc734`.
- HTML beranda memuat **3** `<link rel="preload" ... as="image">` poster.
- Chromium 1440×900, produksi: hitam murni **1,96–2,75%** pada 0–2000 ms setelah kanvas mount (baseline v1.3.98: 26,9%); `initiator: "link"` untuk ketiga poster; semua request `.mp4`/poster membawa `?v=2026-11-28T02%3A58%3A57.912Z`.
- Probe rAF demo live: `flashFrames = 0`.
- Asap live: `mag-live-active` true, kanvas `hidden`, iframe 1152×720, ketiga video `paused`; setelah Escape kanvas `visible`, iframe 0, video resume; **0 console error**.

## Status

Kode + dokumen selesai, **sudah di-commit dan di-deploy ke produksi** pada 2026-12-01. Produksi berjalan v1.3.99.
