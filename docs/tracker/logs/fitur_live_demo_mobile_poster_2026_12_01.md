# Hero: Demo Live Layar Penuh di HP + Poster Ditahan Sampai Demo Siap (v1.3.100, 2026-12-01)

## Laporan Owner

Tindak lanjut tiga temuan sisa v1.3.99:

1. **Geometri demo live di HP** — iframe 1440×900 diperkecil ke lembaran sehingga teks demo tak terbaca dan header kontrol meluber.
2. **Seam loop video hero** (spatial-gallery 21,54%, infinite-canvas 5,3%, os-desktop 4,8%) — **belum dikerjakan**, menunggu keputusan owner + izin upload R2.
3. **Poster dibuang saat iframe `onLoad`** padahal demo masih menampilkan loader sendiri.

Rilis ini mengerjakan #1 dan #3. #2 tetap terbuka.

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

## Keputusan & catatan

- Ambang compact **640 px / 500 px**: tablet portrait 768×1024 **belum** ikut compact (masih frame 614×384) — menunggu keputusan owner.
- Poster `opacity: 0` sengaja **tidak di-unmount** agar fade bisa dibalik saat fokus pindah tanpa remount; `pointer-events: none` + `aria-hidden` menjaga iframe tetap bisa diklik dan tidak terbaca screen reader.
- `next-env.d.ts` sempat berubah ke `.next/dev/types` karena dev server (`next dev -p 3000 --webpack`) berjalan; dikembalikan sebelum commit.

## Sisa pekerjaan

1. **Seam loop video hero** (item #2): butuh re-encode + upload R2 — menunggu izin owner.
2. Keputusan cakupan tablet (768×1024).
3. Deploy produksi — menunggu perintah owner.
