# Hero: Demo Live Layar Penuh di HP + Poster Ditahan Sampai Demo Siap + Seam Loop Hilang (v1.3.100, 2026-12-01/02)

## Laporan Owner

Tindak lanjut tiga temuan sisa v1.3.99:

1. **Geometri demo live di HP** — iframe 1440×900 diperkecil ke lembaran sehingga teks demo tak terbaca dan header kontrol meluber.
2. **Seam loop video hero** (spatial-gallery 21,54%, infinite-canvas 5,3%, os-desktop 4,8%) — media di-encode ulang + upload R2 (2026-12-02).
3. **Poster dibuang saat iframe `onLoad`** padahal demo masih menampilkan loader sendiri.

Rilis ini menyelesaikan ketiganya: #1 dan #3 lewat kode, #2 lewat media (tanpa perubahan kode).

## Diagnosis #3 (rekaman nyata v1.3.99)

| Titik | Bukti terukur |
|---|---|
| Produksi `https://makeitbetter.my.id` | Poster dilepas **641 ms** setelah overlay live terbuka; saat itu iframe baru memuat, belum ada kanvas. |
| Yang tampil setelah poster | Layar drei **`Loading 4.55%`** (`background #171717`, `z-index: 1000`) — menutupi animasi HELLO template (`HelloIntro` `z-[200]`). Terlihat 0,8–4,5 dtk. |
| Konten demo benar-benar siap | **±7,5 dtk** (HELLO selesai + scene 3D siap). |
| Akar | `MagazineShowcase` memakai `onLoad` iframe sebagai penanda siap. `onLoad` hanya berarti dokumen HTML selesai — aset 3D/loader drei/HELLO berjalan setelahnya. |

## Perbaikan

| File | Perubahan |
|---|---|
| `src/components/landing/MagazineShowcase.tsx` | State `demoReady` terpisah dari `liveReady`; poster + pil "Memuat demo live…" ditahan sampai `demoReady`, lalu dilepas dengan fade 280 ms (pil 220 ms). Poster memakai `data-live-poster` (penanda audit). Untuk `spatial-gallery`: poll `[data-preview-loading]` di `contentDocument` tiap 200 ms (minimal 1,2 dtk, 2× kosong berturut-turut, batas aman 12 dtk) — menutup fade-out 300 ms drei. Template lain (`os-desktop`, `infinite-canvas`) tetap `onLoad`: layar boot keduanya adalah konten interaktif, bukan indikator muat. Poll dibersihkan saat fokus pindah/tutup (`clearDemoReadyPoll`). |
| `src/components/templates/spatial-gallery/SpatialScene.tsx` | `LoadingMarker` memakai `useProgress()` drei → `<div data-preview-loading hidden />` selama aset 3D dimuat. |
| `src/components/landing/MagazineShowcase.tsx` (item #1) | `compactStage` (`innerWidth <= 640 \|\| innerHeight <= 500`): overlay `inset: 0`, header 48 px + safe-area, label 1 baris, tombol ikon 32 px, iframe 100% tanpa scale, poster `contain` + blur 18 px. |
| `src/lib/constants.ts` | `APP_VERSION` 1.3.99 → **1.3.100** |
| `CHANGELOG.md` | entri `[1.3.100]` |
| `docs/tracker/INDEX_TRACKER.md` | entri #200 |
| `docs/tracker/logs/fitur_live_demo_mobile_poster_2026_12_01.md` | file ini |

Tidak ada perubahan route, API, D1, atau R2.

## Verifikasi #1 — geometri demo live

| Kasus | Sebelum (v1.3.99) | Sesudah (v1.3.100) |
|---|---|---|
| 390×844 | frame 312×195, header 312×38, grup tombol 167,2×44 (meluber 6 px), label 2 baris | frame **390×844**, header **48**, iframe **390×796**, label **1 baris**, grup tombol **152,2 px** (right 378) |
| 844×390 (landscape) | jalur desktop | iframe **844×342** (layar penuh dikurangi header) |
| 1440×900 | frame 1152×720, header 38 | **tidak berubah** |
| Loading HP | sisa layar hitam | poster tajam tengah + backdrop blur 18 px (opacity 0,55) |
| Rotasi live | — | portrait → landscape → portrait mengikuti; tombol ✕ menutup (class `mag-live-active` hilang); buka ulang & Escape desktop normal |

## Verifikasi #3 — poster vs loader

**Produksi v1.3.99 (baseline):** poster dilepas 641 ms; `Loading 25.00%`/`4.55%` terlihat; konten 7,5 dtk.

**Build lokal (Chromium + GPU, `next start`):**

- `scratch/audit-live-poster-fade.mjs` — spatial-gallery: poster dilepas **3.035 ms** (loader drei sudah hilang), fade terukur pada opacity **0,6177 → 0,0012**, `released while drei loader active: **no**`, 0 console error.
- Run dengan cache dingin: poster bertahan sampai **4,3 dtk** (loader drei selesai 3,99 dtk + fade 300 ms), `demoReady` 4,26 dtk — tetap tidak ada sampel poster 0 saat penanda loader masih ada.
- Mobile 390×844 (`scratch/audit-live-poster-fade-mobile.mjs`): fade mulus (`0,75 → 0,03`), `loadingText` **tidak pernah** terlihat saat poster masih menutup.
- Setelah fade, `hello` (spatial) / konten langsung (os-desktop, infinite-canvas) tampil; `poster` tetap di DOM dengan `opacity: 0` + `pointer-events: none` (tidak menghalangi klik ke iframe).

**Catatan:** pada `spatial-gallery` poster dilepas saat loader drei selesai, lalu pengunjung melihat animasi HELLO template sampai selesai (±7,0 dtk) — animasi boot bawaan, bukan layar "Loading %". Bila owner ingin langsung ke konten, opsi lanjutan adalah menyenyapkan `HelloIntro` untuk demo embed (perlu persetujuan karena mengubah perilaku demo).

## Item #2 — Seam Loop Video Hero (2026-12-02, media saja)

**Pengukuran awal dari frame asli video live:**

| Slot | Frame terakhir vs pertama | Durasi | Ukuran |
|---|---|---|---|
| spatial-gallery | **21,54%** | 12,98 dtk | 2,25 MB |
| infinite-canvas | **5,3%** | 7,7 dtk | 0,59 MB |
| os-desktop | **4,8%** | 9,53 dtk | 2,63 MB |

**Metode:** scan frame 5 fps untuk mencari pasangan `(start, end)` paling mirip, lalu sambung dengan crossfade pendek; khusus spatial dipakai ping-pong karena kamera tidak pernah kembali.

| Slot | Perlakuan | Durasi baru | Ukuran baru |
|---|---|---|---|
| os-desktop | potong 0,6-6,8 dtk + crossfade 0,2 dtk | **6,0 dtk** | 1,75 MB |
| infinite-canvas | potong 2,0-7,4 dtk + crossfade 0,3 dtk | **5,1 dtk** | 0,36 MB |
| spatial-gallery | ping-pong 0,4-8,8 dtk (maju + mundur) | **16,8 dtk** | 2,79 MB |

- Poster tiap slot dibuat ulang dari frame pertama video baru (`hero-<slot>-poster.jpg`), jadi transisi poster → video tetap satu frame.
- Strip frame batas diperiksa visual: os (closed desktop → closed desktop, tanpa ghost), infinite (grid → grid, identik), spatial (turnaround 8,4 dtk nyaris diam).
- Frame terakhir vs pertama file hasil: os 1,08%, infinite 0,36%, spatial 2,93% — satu langkah frame normal, bukan lompatan.

**Upload produksi:** `POST /api/admin/upload` + `PUT /api/admin/hero-videos` lewat sesi admin mint (owner mode + CSRF). 6 file R2 (3 video + 3 poster) diverifikasi **sha256 byte-identik**; D1 diperbarui ke `?v=2026-12-02T01%3A02%3A02.234Z`.

**Bukti produksi — video asli diukur lewat `requestVideoFrameCallback` + canvas:**

| Slot | Diff di titik loop | Median diff normal | Maks diff normal |
|---|---|---|---|
| os-desktop | **0,99%** | 0,09% | 12,78% |
| infinite-canvas | **0,21%** | 0,01% | 10,19% |
| spatial-gallery | **0,49%** | 0,07% | 3,64% |

Diff titik loop jauh di bawah lonjakan normal, 0 console error, beranda sudah menyajikan `?v=2026-12-02...`.

## Verifikasi Produksi v1.3.100 (deploy 2026-12-02)

Deploy `npm run deploy` sukses dari commit `d40122a`; Worker Version ID **`6dc923cf-9799-4f22-8f3c-a6425695f4a1`**, `/api/health` → `version: "1.3.100"`, database connected.

**Geometri demo live (Chromium + GPU, produksi):**

| Kasus | Frame | Header | Iframe | Label | Grup tombol |
|---|---|---|---|---|---|
| 390×844 | **390×844** (0,0) | 48 px | **390×796** | 1 baris | right 378 < 390 |
| 844×390 | **844×390** | 48 px | **844×342** | 1 baris | right 832 < 844 |
| 1440×900 | 1152×720 (144,90) | 38 px | 1152×720 | 1 baris | right 1283 < 1296 |

**Poster ditahan sampai demo siap (produksi):**

- os-desktop: poster dilepas 1.482 ms, fade `0,87 → 0,22 → 0,08 → 0`, `loadingText` tidak pernah terlihat, 0 console error.
- spatial-gallery (dicoba beberapa titik sampai slot ini terbuka): penanda drei terdeteksi **5 sampel**; poster dilepas **1.236 ms** saat penanda sudah hilang; fade `0,87 → 0,49 → 0,12 → 0,03`; teks "Loading %" hanya ada saat poster masih opacity 1 (tertutup), dan sudah hilang saat poster 0. 0 console error.

## Keputusan & catatan

- Ambang compact **640 px / 500 px**: tablet portrait 768×1024 **tidak** ikut compact (frame 614×384) — owner memilih biarkan seperti sekarang (2026-12-02).
- `spatial-gallery` memakai ping-pong karena selisih frame terbaik untuk segmen ≥8 dtk masih 9,79%; alternatif crossfade 0,8 dtk akan menimbulkan ghosting. Bila owner lebih suka durasi pendek, alternatifnya potong 3,2-6,2 dtk (3 dtk) — tapi adegannya nyaris diam.
- Poster `opacity: 0` sengaja **tidak di-unmount** agar fade bisa dibalik saat fokus pindah tanpa remount; `pointer-events: none` + `aria-hidden` menjaga iframe tetap bisa diklik dan tidak terbaca screen reader.
- `next-env.d.ts` sempat berubah ke `.next/dev/types` karena dev server (`next dev -p 3000 --webpack`) berjalan; dikembalikan sebelum commit.

## Sisa pekerjaan

1. Tidak ada. Kode v1.3.100 (item #1 & #3) **sudah deploy** 2026-12-02 (Worker Version `6dc923cf-9799-4f22-8f3c-a6425695f4a1`), media item #2 live di R2 + D1.
2. Tidak ada temuan visual terbuka dari tiga item ini.
