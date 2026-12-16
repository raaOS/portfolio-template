# Tracker Log: Hero Storefront — Demo Live Muat-Saat-Klik & Batas 1 Video Hero (v1.5.7, 2026-12-16)

**Status:** 🟢 Completed & diverifikasi di build produksi lokal (**belum deploy**; produksi masih v1.4.4)
**Tanggal:** 2026-12-16

## 🎯 Masalah (Laporan Owner)

1. Saat sesi awal (cold browser) membuka halaman utama `makeitbetter.my.id`, halaman terasa berat / macet beberapa menit baru bisa dipakai. Owner juga mengkhawatirkan skala bila jumlah template mencapai 20+.
2. Saat lembaran diklik di awal, demo live tampak keluar dari tumpukan lalu "berkedip dan hilang".

## 🔍 Diagnosis Terukur (Produksi v1.4.4, Playwright 4 Mbps + CPU 4×)

1. **Penyebab buka pertama berat:** `MagazineShowcase.tsx` memuat iframe demo tersembunyi 1 detik setelah halaman tampil (`warmTimer` + `getFrontIndex()`) dan mem-prefetch semua `/preview/*` pada 0,8 detik. Iframe tersembunyi itu langsung mengunduh JS/CSS + media/video proyek demo (±5–39 MB) sebelum pengunjung menyentuh apa pun. Ditambah 3 Video Hero (`VIDEO_LAYERS = 4`, `preload = 'metadata'`) sebesar ±4,9 MB.
2. **Penyebab tampak "berkedip dan hilang":**
   - Produksi masih di **v1.4.4** (perbaikan v1.4.5 "hanya tombol ✕ yang menutup" belum di-deploy), sehingga klik panik di luar frame/backdrop saat demo masih memuat langsung menutup demo.
   - Saat frame live terbuka di buka pertama, latar gelap kosong hanya memiliki pil teks kecil di tepi bawah — terlihat seperti kotak hitam kosong / gagal muat selama beberapa detik.
   - *(Catatan dev-only)* Di `next dev` lokal, Fast Refresh bisa memicu reload halaman induk saat iframe pertama kali mengompilasi `/preview/*`; di build produksi (`next start`), tidak ada reload (`nav=navigate` 1×).

## 🛠️ Perubahan (v1.5.7)

| File | Perubahan |
|---|---|
| `src/components/landing/MagazineShowcase.tsx` | Hapus `warmTimer` (iframe otomatis 1 dtk), hapus `liveStateRef`/`preloadingStateRef`, hapus `useEffect` `<link rel="prefetch">` semua `/preview/*`. Ganti pil bawah `!demoReady` menjadi indikator spinner + nama template di tengah frame (`.mag-live-loading`). |
| `src/components/landing/landing.css` | Tambah gaya `.mag-live-loading`, `.mag-live-loading-sub`, `.mag-live-spinner` (+ dukungan `prefers-reduced-motion`). |
| `src/components/landing/magazine/magazineConfig.ts` | `VIDEO_LAYERS` `4` → `1`; tambah `prefersStaticHero()` (`saveData`, lebar `<=640px`, atau tinggi `<=500px`). |
| `src/components/landing/magazine/MagazineScene.ts` | Hapus `getFrontIndex()`; `setupVideos()` skip jika `prefersStaticHero()`, set `el.preload = 'none'`, dan batasi pembuatan elemen `<video>` maksimal `VIDEO_LAYERS`; `updateVideos()` hanya memilih URL yang ada di `videoUrls`. |
| `src/components/landing/__tests__/magazine-showcase.test.tsx` | Update test `VIDEO_LAYERS === 1` + tambah test `prefersStaticHero()`. |
| `src/components/landing/__tests__/magazine-orderable.test.tsx` | Hapus mock `getFrontIndex`; tambah 2 test: tanpa ketukan tidak ada iframe/prefetch walau ditunggu 10 dtk, ketukan langsung memasang iframe template tersebut. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.5.6` → `1.5.7` + catatan rilis `[1.5.7]`. |

## ✅ Hasil Verifikasi

### Gate Otomatis
- `npx vitest run src/components/landing src/lib/constants.test.ts`: PASS.
- `npx eslint src/components/landing src/lib/constants.ts`: 0 error.
- `npx tsc --noEmit`: 0 error.

### Pengukuran Browser (Playwright, jaringan 4 Mbps / RTT 150 ms, 25 detik tanpa klik)

| Mode | Sebelum (Prod v1.4.4) | Sesudah (Build Prod v1.5.7) | Penghematan |
|---|---|---|---|
| Desktop `1440×900` | **11,30 MB** (video 4,78 MB + demo 4,98 MB, `iframe=1`) | **2,80 MB** (video 1,75 MB + demo 0 MB, `iframe=0`) | **−75%** |
| Mobile `390×844` | **11,98 MB** (video 4,90 MB + demo 6,02 MB, `iframe=1`) | **1,04 MB** (video 0 MB + demo 0 MB, `iframe=0`) | **−91%** |

### Uji Klik Pertama (Build Produksi v1.5.7, 4 Mbps + CPU 4×)
- **Desktop:** klik lembaran → pil `Menyiapkan demo live…` → frame tampil dengan spinner *"Memuat demo live… Infinite Canvas · buka pertama bisa beberapa detik"* → demo tampil penuh & tetap terbuka (`live masih terbuka = true`, 0 reload, 0 error).
- **Mobile:** klik lembaran → spinner tengah *"Memuat demo live… OS Desktop · buka pertama bisa beberapa detik"* → demo tampil penuh & tetap terbuka (`live masih terbuka = true`, 0 reload, 0 error).

## 📌 Catatan Handoff
- Belum di-deploy ke produksi (`makeitbetter.my.id` masih v1.4.4). Deploy menunggu izin owner.
- **Rekomendasi aset:** saat mengunggah Video Hero baru, jaga ukuran MP4 ≤ 1 MB (720p, 5–8 dtk) dan poster ≤ 80 KB agar desktop tetap di bawah ~2 MB.
