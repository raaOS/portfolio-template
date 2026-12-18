# Redesign Homepage Marketing 6 Section + Kuota Media 10 GB (v1.6.9, 2026-12-18)

## Ringkasan
Mengubah halaman utama storefront (`/`) yang sebelumnya terkunci `100vh` (hanya tumpukan 3D `MagazineShowcase` + `<h1>` `sr-only`) menjadi halaman penjualan interaktif 6 section dengan gaya Minimal Brutalism (`#FFFFFF` / `#F8F8F6` / `#0D0D10` / `#1E45FB` / `#CDF22B`), copywriting EBT Opsi A (anti-langganan & kepemilikan penuh), *Concrete Framing* ala Apple, dan *Objection Handling*, serta menyinkronkan kuota media default ke **10 GB (`10000` MB)** dengan indikator peringatan kuning/merah di Workspace klien.

## Daftar File Dimodifikasi / Dibuat
1. `src/lib/product/siteQuota.ts` — Default fallback `STORAGE_MB` diubah `5000` → `10000` MB (10 GB).
2. `.env.example` — Default `STORAGE_MB="10000"`.
3. `src/app/api/admin/sites/route.test.ts` — Menyesuaikan ekspektasi default `storageMb: 10000`.
4. `src/app/api/admin/storage-stats/route.ts` & `route.test.ts` — Menambahkan `quotaUsage` (`usedBytes`, `usedMb`, `limitMb`, `percent`, `level: 'normal' | 'warning' | 'critical'`, `available`) dan unit test threshold `80%` (`warning`) & `92%` (`critical`).
5. `src/app/workspace/hooks/useStorageStats.ts` & `src/app/workspace/desktop/status-popouts/StorageBreakdown.tsx` — Menampilkan meteran pemakaian kuota R2 (`progressbar`) lengkap dengan peringatan amber (`>= 75%`) dan merah (`>= 90%`).
6. `src/components/landing/magazine/MagazineScene.ts` — `onWheel` kini hanya mencegat scroll horizontal / `Shift+wheel` untuk koridor 3D; scroll vertikal biasa diteruskan ke halaman agar pengunjung tidak terjebak di Hero.
7. `src/app/page.tsx` — Mengirim `basePrice` & `bundleTiers` live dari D1 ke `<LandingPage />`.
8. `src/components/landing/LandingPage.tsx` & `src/components/landing/landing.css` — Section 1 Hero EBT Opsi A di atas koridor 3D + navbar adaptif saat scroll (`is-scrolled`) + tombol `Pesan` + dukungan `body.mag-live-active` fixed penuh tanpa terpotong saat halaman sudah di-scroll.
9. `src/components/landing/LandingSections.tsx` & `src/components/landing/landing-sections.css` — Implementasi interaktif Section 2 (4 jaminan), Section 3 (switcher 4 gaya template), Section 4 (pipeline arsitektur Cloudflare gelap terinspirasi Framer Performance), Section 5 (pratinjau interaktif Workspace + perbandingan jujur), & Section 6 (FAQ akordeon + CTA penutup + footer).
10. `src/components/landing/__tests__/landing-a11y.test.tsx` — Menambahkan verifikasi heading terlihat, prop `basePrice`, dan interaksi 4 komponen baru (template switcher, pipeline Cloudflare, Workspace tabs, FAQ accordion).
11. `src/lib/constants.ts` & `CHANGELOG.md` — Bump versi `1.6.8` → `1.6.9`.

## Catatan Verifikasi
- `node $env:USERPROFILE\.agents\skills\unslop-anything\scripts\detect.js src/components/landing`: 0 temuan blocking/noticeable; temuan `animate-layout` pada transisi `padding` navbar sudah diperbaiki.
- **Perbaikan polish responsif (berdasarkan 6 screenshot owner):**
  - Tabs 4 template di mobile (`<= 640px`) diubah menjadi grid simetris `2×2` (tidak ada tab sendirian di baris bawah).
  - Semua grid single-column breakpoint diubah ke `minmax(0, 1fr)` + `min-width: 0` + `box-sizing: border-box` untuk mencegah clipping kanan pada deskripsi & tombol `.hm-demo-stage`.
  - Tabs Workspace mobile diubah menjadi grid simetris 3 kolom (`flex-direction: column`, ikon di atas teks) agar tulisan tidak pernah keluar tombol.
  - Kartu perbandingan `Make it Better Studio` diubah ke dark contrast `#0D0D10` + aksen `#CDF22B` (menghapus garis biru atas yang memotong radius sudut).
  - Footer dirombak ke struktur 2 grup (`Produk` & `Legal`) dengan override `min-height: 0` dari `globals.css` agar rapi di HP maupun desktop.
  - Navbar `.wave-nav-floating.is-scrolled` dibuat solid `#ffffff` + tinggi tombol `Pesan` & burger sejajar `36px`.
- **Audit Playwright multi-viewport (`360×800`, `390×844`, `768×1024`, `1440×900`):** `docOverflow: 0`, `bodyOverflow: 0`, `clipped: false`, `scrollOverflow: 0` pada seluruh elemen target, dan screenshot visual diperiksa langsung.
- **Audit & Treat `unslop-anything` (visit `2026-12-18-0038-home.md` → `2026-12-18-0049-home.md`, skor `18/24 → 22/24 Discharged`):**
  - `StorefrontMotion.tsx` & 4 `AnimatePresence` di `LandingSections.tsx` dibuat SSR-safe & `opacity: 1` at rest (`hiddenElementsNoJs: 18 → 0`, `hiddenUnderReducedMotion: 18 → 0`, `CONSOLE_ERRORS_COUNT: 0` tanpa hydration mismatch).
  - Section 4 meratakan nested borders 3 lapis menjadi 1 bingkai luar + hairline internal + `white-space: nowrap` pada `1,8 GB / 10 GB`.
  - Hero menghapus pil 3-frasa bertitik tengah & pil scroll duplikat di pojok kanan bawah; navbar dibuat selalu solid `#ffffff` agar selalu terbaca di atas blok gelap; `:focus-visible` diseragamkan ke `2px solid #1E45FB`.
  - Section 5 menghapus titik hijau dekoratif + tombol biru palsu, menggantinya dengan label netral (`CRUD Proyek`, `Editor Visual`, `Ekspor D1 JSON`) + tag `"Contoh tampilan"`; Section 2 menyisakan 1 sorotan `10 GB GRATIS`; Lucide diseragamkan ke `strokeWidth={1.75}`; 3 menu navbar (`Fitur`, `Harga`, `Cara Pesan`) dipertahankan sesuai Opsi A owner.
- **Finalisasi Arsitektur Homepage & Panel Info Live Web (sesuai keputusan akhir owner):**
  - Menghapus Section `#demos` (katalog grid) dan tombol kedua Hero (`Lihat 4 Gaya Demo`) agar homepage ringkas & siap menampung 20+ template di koridor 3D tanpa memperpanjang scroll.
  - Memindahkan deskripsi, target audiens (`audience` di `templates.ts`), 4 fitur utama, harga, dan tombol CTA `Pesan` ke komponen baru `src/components/landing/LiveTemplateInfoPanel.tsx` yang tampil di **panel samping kanan (`336 px`) Live Web** pada desktop (sambil menjaga rasio demo Live Web `16:10` sejati — terverifikasi `904×565`, rasio `1.60`) dan sebagai **sheet tombol `Info`** di HP agar demo tetap layar penuh.
  - Menghapus efek kabut/shadow putih saat pindah section (`theme-morph` opacity & fade `opacity: 0.25 → 1` dihapus); Section `02` (`#performa`) langsung solid `#0D0D10` dan `useHomepageGsap.ts` murni gerak geometris (`scaleX`, `clip-path`, `transform`) pada `opacity: 1`.
  - Terverifikasi Playwright desktop (`1280×800`: `panelW: 336`, `demoRatio: 1.60`, `errs: 0`, `overflowX: 0`) & mobile (`390×844`: `mobileSheet.found: true`, `errs: 0`, `overflowX: 0`) serta inspeksi visual screenshot.
- `tsc --noEmit`, `eslint`, dan `vitest` landing suite lulus 0 error / 0 warning setelah seluruh perubahan selesai.
