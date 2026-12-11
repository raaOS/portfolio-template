# Hero Demo Live: Hanya Tombol ✕ yang Menutup (v1.4.5, 2026-12-11)

## Laporan Owner

> "masih ada close terus diawal2 masuk web" — demo live di hero tetap
> kembali ke tumpukan setiap kali dibuka, padahal sudah diperbaiki berkali-kali.

Keputusan owner lewat pilihan arah perbaikan: **"Kunci tutup, hanya ✕"** —
backdrop dan Esc tidak boleh menutup demo lagi.

## Konteks Terverifikasi

- Produksi `makeitbetter.my.id` sudah **v1.4.4** (`GET /api/health`,
  2026-12-11) — jadi bukan masalah perbaikan sebelumnya belum ter-deploy.
- Kode `MagazineScene` **tidak punya timer auto-close**. Pada v1.4.4 demo
  hanya bisa tertutup oleh:
  1. tombol ✕ (selalu),
  2. klik backdrop (setelah guard 0,6 dtk + demo terlihat 1,5 dtk),
  3. Esc (setelah guard yang sama).
- Artinya keluhan "masih ketutup" berasal dari dua jalur tak sengaja yang
  masih hidup (backdrop & Esc), bukan demo yang menutup sendiri.

## Perubahan (v1.4.5)

| File | Perubahan |
|---|---|
| `src/components/landing/MagazineShowcase.tsx` | Backdrop jadi scrim visual tanpa `onClick` (`aria-hidden`, `cursor: default`) — menahan klik agar tidak menembus kanvas, tetapi tidak menutup. `closeLive()` tanpa argumen/guard dan hanya dipasang di tombol ✕. Guard `canDismissLive`, ref `demoReadyAt`/`demoReadyRef`/`liveOpenedAt`, serta wiring `scene.canReleaseForEscape` dihapus. `title` tombol ✕ menjadi "Tutup demo live". |
| `src/components/landing/magazine/MagazineScene.ts` | Esc hanya memanggil `releaseFocus()` bila `!this.liveActive` (membatalkan lembaran yang naik tetapi belum live). Saat demo live, Esc diabaikan. Properti `canReleaseForEscape` dihapus. |
| `src/components/landing/magazine/magazineConfig.ts` | `LIVE_CLOSE_GUARD_MS` & `LIVE_VISIBLE_GUARD_MS` dihapus (tidak ada pemakai). |
| `src/components/landing/__tests__/magazine-showcase.test.tsx` | Dua test guard v1.4.4 diganti satu test invarian: backdrop tanpa `closeLive(true)/canDismissLive`, tombol ✕ tetap memanggil `closeLive`, dan scene mensyaratkan `!this.liveActive` sebelum Esc menutup. Test `notranslate` & pil "Menyiapkan demo live…" dipertahankan. |
| `src/lib/constants.ts` | `APP_VERSION` 1.4.4 → **1.4.5**. |
| `CHANGELOG.md` | Entri `[1.4.5]` — perubahan perilaku + alasan. |

## Verifikasi

**Gate statis & unit:**

- `npx tsc --noEmit` → **0 error**.
- `npx eslint` pada 5 file yang diubah → **0 error**.
- `npx vitest run` → **175 file / 1461 test PASS**.
- `npm run build` → **exit 0** (82/82 static pages).

**Browser — build produksi lokal (`npm start`, 1440×900 & 390×844):**

| Skenario | Hasil |
|---|---|
| Desktop 3 siklus buka/tutup | Klik backdrop kiri, backdrop kanan, dan Esc **tidak menutup** (overlay + iframe tetap ada); ✕ menutup seketika tiap siklus. |
| Desktop diam 20 detik | Demo tetap terbuka; ✕ menutup. |
| HP 390×844 | Esc diabaikan saat live; diam 5 detik tetap terbuka; ✕ menutup. |
| Console | **0 console error, 0 page error** di desktop & HP. |

Bukti screenshot (gitignored, di `scratch/`):
`hero-close-x-desktop.png`, `hero-close-x-mobile.png`.

## Status

- Commit **`751f91b`** sudah di-push ke `origin/main`.
- Kode + dokumentasi selesai; **belum deploy**. Produksi masih **v1.4.4**.
- Deploy hanya setelah perintah eksplisit owner; setelah deploy ulangi uji
  backdrop/Esc/✕ di produksi dan cek `/api/health` = **1.4.5**.

## Catatan untuk AI Berikutnya

- **Jangan hidupkan kembali** tutup lewat backdrop, Esc saat live, atau guard
  tutup apa pun. Satu-satunya jalur tutup adalah tombol ✕ (tetap tombol asli
  sehingga bisa dijangkau keyboard).
- Esc hanya untuk membatalkan lembaran yang **belum** live (mencegah macet
  bila suatu slot tidak punya `previewUrl`).
- Jika keluhan "demo tertutup sendiri" muncul lagi setelah v1.4.5, berarti
  jalurnya di luar backdrop/Esc (mis. remount/iframe). Langkah berikutnya:
  instrumentasi `onLiveEnd` (catat stack/penyebab), bukan menambah guard baru.
