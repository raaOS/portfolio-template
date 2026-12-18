# Tracker Log: Hero Storefront — Percepatan Demo Live Web & Penutupan Celah Esc/Timeout/Header (v1.6.6, 2026-12-17)

**Status:** 🟢 Completed (diverifikasi lokal) — **belum deploy**
**Tanggal:** 2026-12-17

## 🎯 Ringkasan Permintaan Owner

Analisa mengapa Live Web di hero storefront muncul agak lama (tidak instan), pastikan tidak ada bug "gagal live / kembali ke tumpukan" seperti sebelumnya, lalu perbaiki 2 celah + seluruh saran percepatan tanpa mengorbankan ringannya buka pertama (0 MB sebelum klik).

## 🔍 Hasil Analisa & Audit

- **Jalur bug lama ("kembali ke tumpukan" saat sudah live):** Sudah aman di kode lokal sejak v1.4.5 — tidak ada timer auto-close, backdrop inert tanpa `onClick`, `Esc` diabaikan saat `liveActive`, hanya tombol `✕` yang menutup, dan auto-translate diblokir (`translate="no"` + `notranslate`). *(Catatan: produksi `makeitbetter.my.id` masih di v1.4.4.)*
- **Penyebab lambat utama:**
  1. Preload otomatis dicabut di v1.5.7 (buka awal 0 MB) → iframe baru mulai fetch saat klik.
  2. `MagazineShowcase` mengunci iframe di `opacity: 0` + spinner sampai `window.onload` penuh (menunggu gambar/ikon terakhir).
  3. Menutup `✕` menghancurkan iframe total → buka ulang template yang sama membangun ulang dari nol.
- **Celah ditemukan:**
  1. **[🟠 Penting]** `Esc` saat fase naik 0,43 dtk (`!liveActive`) mengembalikan lembaran ke tumpukan tanpa memanggil `onLiveEnd` → pil *"Menyiapkan demo live…"* & iframe 1×1 macet.
  2. **[🟠 Penting]** Tidak ada batas timeout fallback `demoReady` untuk template non-spatial jika 1 aset di iframe lambat/hang.
  3. **[🟡 Rapikan]** `X-Frame-Options: DENY` di `next.config.mjs` tidak selaras dengan CSP `frame-ancestors 'self'`.

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `src/components/landing/magazine/MagazineScene.ts` | Perbaiki `releaseFocus(options?: { silent?: boolean })` agar tetap memanggil `onLiveEnd?.()` saat lembaran dibatalkan di fase naik (`wasRising`). *(Catatan: prefetch `onPointerHint` dicabut setelah uji log dev membuktikan double request paralel `/preview/*`.)* |
| `src/components/landing/MagazineShowcase.tsx` | Lepas spinner lebih awal begitu dokumen iframe target `interactive` & ter-paint (`isIframeDocumentPainted`, poll 100 ms) + timeout fallback 4 dtk (non-spatial) & 12 dtk (`spatial-gallery`, poll 120 ms). Tambah keep-alive 1 iframe non-WebGL terakhir (60 dtk TTL + auto-pause media + auto-cleanup saat tab hidden; template WebGL 3D & YouTube aktif tetap unmount penuh). |
| `src/contexts/LanguageContext.tsx` | Simpan objek `LanguageContext` pada `globalThis[Symbol.for('portfolio_os.language_context')]` + fallback default `'id'` agar route `/preview/*` tidak melempar `useLanguage must be used within LanguageProvider` saat HMR/multi-chunk reload. |
| `next.config.mjs` | Ubah `X-Frame-Options` dari `DENY` → `SAMEORIGIN` agar selaras dengan CSP `frame-ancestors 'self'`. |
| `src/components/landing/__tests__/magazine-orderable.test.tsx` | Tambah 5 tes regresi: batal `arming` (`onLiveEnd`), readiness `interactive` tanpa tunggu `onLoad`, timeout fallback 4 dtk, keep-alive 1 iframe non-WebGL + TTL 60 dtk, dan non-keep-alive untuk template WebGL (`spatial-gallery`). |
| `src/components/landing/__tests__/magazine-showcase.test.tsx` | Tambah guard regresi `wasRising` di `MagazineScene.releaseFocus` & `X-Frame-Options: SAMEORIGIN` di `next.config.mjs`. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.6.5` → `1.6.6` + entri `[1.6.6]`. |

## ✅ Verifikasi

- `npx tsc --noEmit -p tsconfig.json`: **0 error**.
- `npx eslint` pada seluruh file yang diubah + `src`: **0 error**.
- `npx vitest run` penuh (sebelum cabut prefetch) **226/226 file / 1.787/1.787 tes PASS**; verifikasi ulang terarah setelah perbaikan double-fetch & `LanguageContext`: **9/9 file / 68/68 tes PASS**.
- **Belum dicek:** verifikasi browser langsung pada build produksi / deploy ke `makeitbetter.my.id` (produksi masih v1.4.4, deploy menunggu perintah owner).
