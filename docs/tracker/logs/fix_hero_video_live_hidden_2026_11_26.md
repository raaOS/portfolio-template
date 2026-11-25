# Hero: Video Hero Hanya di Tumpukan — Tidak Tampak Saat Demo Live (v1.3.97, 2026-11-26)

## Laporan Owner

> "bisa gak di atur Video Hero hanya aktif di tumpukan saja tidak perlu ada dan kebawa dan tampil saat live demo template di klik jadi dari detik awal demo template di klik sampai di close tidak perlu ada Video Hero, karena mengakibatkan bg visual glitch dan kalau bisa live demo itu sudah siap jangan dulu loading lama ditutup Video Hero baru live"

Dua permintaan:
1. Video Hero hanya boleh aktif di tumpukan; saat lembaran diklik sampai demo live ditutup, tidak boleh ada Video Hero.
2. Demo live sebaiknya sudah siap — jangan menunggu video ditutup dulu.

## Diagnosis (produksi + build lokal)

Alat: Chromium via `browse` ke `https://makeitbetter.my.id` dan dev server lokal, viewport 1920×855.

| Waktu setelah klik | Terukur |
|---|---|
| 0 ms | `onTap` → `onFocusStart`; iframe preload mulai (1×1) |
| ~80 ms | iframe preload ada; video masih `playing` |
| ~200 ms | video `paused` (mesh video disembunyikan `updateVideos`) |
| 0–560 ms | lembaran naik; yang terlihat = tekstur atlas (poster/screenshot) |
| ~900–1500 ms | `onLive`; iframe live tampil 1094×684 |

Temuan:
1. **Video memang berhenti ±200 ms setelah klik** — bukan tetap diputar saat live. Penyebab yang terlihat sebagai "Video Hero kebawa" adalah **tumpukan koridor + poster/cover lembaran masih tampak di belakang overlay live**, karena backdrop hanya `rgba(0,0,0,0.4)`.
2. **Poster/screenshot ikut terlihat di latar belakang** saat live; pada slot `os-desktop`, poster itu berasal dari rekaman/video yang sama sehingga tampak seperti Video Hero yang belum hilang.
3. **Iframe live sudah mulai dimuat bersamaan dengan video dihentikan** (bukan setelah video ditutup), tetapi overlay baru muncul setelah animasi angkat ±0,56 dtk selesai.
4. **Temuan data:** `heroVideos` D1 hanya berisi `os-desktop → hero-os-desktop.mp4`, tetapi isi rekamannya adalah **Spatial Gallery** (biru KVS). `heroPosters` kosong (video diunggah sebelum fitur auto-poster v1.3.57). `public/landing/os-desktop.webp` juga gambar Spatial Gallery; `spatial-gallery.webp` dan `infinite-canvas.webp` masih berupa layar loading. Ini masalah konten, bukan kode — belum diubah.

## Perbaikan

| File | Perubahan |
|---|---|
| `src/components/landing/magazine/MagazineScene.ts` | Tambah `suspendVideos()` (sembunyikan semua `videoMeshes` + `pause()` semua elemen `<video>`), dipanggil **langsung di `onTap`** sebelum animasi angkat. Tidak menunggu frame render berikutnya. |
| `src/components/landing/landing.css` | `body.mag-live-active .mag-stage canvas { visibility: hidden; }` — saat demo live aktif, seluruh kanvas koridor (termasuk poster/Video Hero) disembunyikan. Latar belakang brand (split off-white/biru) tetap terlihat. |
| `src/lib/constants.ts` | `APP_VERSION` 1.3.96 → **1.3.97** |
| `CHANGELOG.md` | entri `[1.3.97]` |
| `docs/tracker/INDEX_TRACKER.md` | entri #197 |
| `docs/tracker/logs/fix_hero_video_live_hidden_2026_11_26.md` | file ini |

Tidak ada perubahan route, API, D1, atau R2. Video kembali diputar otomatis setelah lembaran turun dan kembali ke tumpukan (`updateVideos` tetap menjadi penjaga rutin).

## Verifikasi

**Gate:** `tsc --noEmit` 0 error; `eslint` pada file yang diubah bersih; `vitest` magazine-showcase **15/15** + constants **6/6 PASS**.

**Chromium lokal (dev server, 1920×855):**

- Sebelum klik: kanvas `visibility: visible`, video `paused: false`.
- Tepat setelah klik: video `paused: true` (seketika, bukan menunggu frame berikutnya).
- Saat live: `document.body.classList.contains("mag-live-active") === true`, kanvas `visibility: hidden`, iframe live 1094×684, video tetap `paused: true`.
- Screenshot live: tidak ada tumpukan/poster/Video Hero di sekitar demo; hanya latar split off-white/biru yang diredupkan.
- Setelah Esc + fokus tab: kanvas `visibility: visible` lagi, iframe 0, video `paused: false` (resume).

## Status

- **Kode + dokumen + gate selesai; BELUM deploy.** Produksi masih `1.3.96`.
- Deploy hanya dijalankan setelah perintah owner.
- Tindak lanjut konten yang disarankan (di luar kode): rekam ulang demo **OS Desktop** dan unggah ke slot `os-desktop` lewat panel **Video Hero**; poster otomatis akan dibuat dan menggantikan screenshot statis. Ganti juga `public/landing/*.webp` yang masih menampilkan layar loading bila ingin cover statis yang rapi.
