# Bug: Klik Lembaran Hero Kadang Tidak Membuka / Demo Live Langsung Tertutup (v1.3.94, 2026-11-23)

## Laporan Owner

> "kadang berhasil kadang tidak saat diklik" dan "begitu diklik, dia sempat muncul/membesar tapi tiba-tiba langsung tertutup kembali ke tumpukan majalah."

Laporan susulan setelah perbaikan di atas:

> "aku udh test magazine-showcase, dia pas di klik pertama kali gak bisa muncul live webnya, kembali ke tumpukan, dan di klik ke 2 alinya baru mau."

## Status Awal (kerja agent sebelumnya)

Agent sebelumnya (Google Antigravity) sudah menganalisis dan **menerapkan 4 perbaikan kode** di `src/components/landing/MagazineShowcase.tsx`, lalu commit `b188958` (`fix(MagazineShowcase): live web click reliability — 4 fixes (v1.3.94)`, 2026-11-21):

| # | Perubahan | Status |
|---|---|---|
| 1 | `TAP_SLOP` 6 → 14 px | ada di commit |
| 2 | Tap pada lembaran terfokus tidak lagi memanggil `releaseFocus()` | ada di commit |
| 3 | Guard tutup backdrop 300 → 600 ms | ada di commit |
| 4 | `pick()` fallback 3×3 piksel | ada di commit |

**Yang belum dikerjakan (ditemukan saat melanjutkan):**

- `APP_VERSION` masih `1.3.93` padahal commit mengklaim v1.3.94 → `constants.test.ts` (versi = entri teratas CHANGELOG) akan gagal.
- `CHANGELOG.md` belum punya entri `[1.3.94]` — portal `PENGELOLA_KLIEN.bat` akan menampilkan versi lama.
- Belum ada log tracker (file ini) dan entri index.
- Sisa kode mati: `TAP_GUARD_MS` sudah dihapus tetapi field `focusStamp` + komentarnya masih ada (di-assign, tidak pernah dibaca).
- Belum ada verifikasi gate (tsc/lint/test) maupun verifikasi browser.

## Diagnosis (diringkas dari analisis agent sebelumnya, diverifikasi ulang di kode)

1. **Tap kedua = perintah tutup.** `onTap()` lama memanggil `releaseFocus()` bila `focus.index >= 0` setelah guard 700 ms. Animasi angkat ≈0,6 detik, jadi double-click atau ketukan iseng mendarat tepat saat overlay baru tampil → lembaran terhempas kembali.
2. **Backdrop menangkap sisa gestur.** `closeLive` hanya dijeda 300 ms; klik di luar frame setelahnya langsung menutup.
3. **Toleransi tap terlalu ketat.** `TAP_SLOP = 6` px; pergeseran wajar mouse/trackpad 7–10 px dianggap drag koridor → tap tidak terbaca.
4. **Hit-test tipis.** `pick()` merender offscreen dan membaca 1 piksel; lembaran miring dari sudut curam sehingga piksel di tepi/celah sering `0x000000` (miss) → klik tidak bereaksi.

## Akar Masalah Susulan — "klik pertama gagal, klik kedua baru mau" (v1.3.94 lanjutan)

`onTap()` (v1.3.94) mengabaikan **semua** tap selama `focus.index >= 0`. Setelah demo ditutup, `releaseFocus()` hanya menyetel `focus.target = 0`; `focus.index` baru kembali `-1` ketika animasi turun selesai (`viewDuration` ≈ **0,56 detik**). Selama jendela itu:

- `onPointerDown` menghitung `hit = -1` (karena `focus.index >= 0`), dan
- `onTap()` langsung `return`.

Hasilnya tap pertama setelah menutup demo **mati total** — terlihat seperti "lembaran kembali ke tumpukan" — lalu tap kedua (setelah animasi turun selesai) baru membuka.

**Dibuktikan di browser** (dev, `localhost:3000`): buka demo → tutup lewat backdrop → klik lembaran 100 ms kemudian → `iframe = 0` (gagal); klik lagi → `iframe = 1`. Log menampilkan `tap armed {hit: -1, focus: 9}` lalu `onTap {hit: -1, focus: 9}` — hit sengaja dikosongkan karena masih ada fokus.

**Perbaikan:** hit dihitung juga saat lembaran sedang turun (`focus.target === 0`), dan `onTap()` boleh memulai fokus baru pada fase itu. Tap saat naik/live (`focus.target === 1`) tetap tidak membatalkan demo. Lembaran yang sama naik kembali mulus (tidak di-reset); lembaran berbeda mulai dari tumpukan (`t = 0`) dan `fired` di-reset agar `onLive` pasti terpicu lagi.

## Perbaikan

| File | Perubahan |
|---|---|
| `src/components/landing/MagazineShowcase.tsx` | (sudah di commit `b188958`) `TAP_SLOP` 14, tap fokus tidak menutup, guard backdrop 600 ms, pick fallback 3×3. **Susulan sesi ini:** hapus `focusStamp` + komentar usang (kode mati setelah `TAP_GUARD_MS` dihapus); **izinkan tap saat animasi turun** (`onPointerDown` menghitung `hit` bila tidak `rising`, `onTap` memulai fokus baru saat `target === 0`). |
| `src/lib/constants.ts` | `APP_VERSION` 1.3.93 → **1.3.94** |
| `CHANGELOG.md` | entri `[1.3.94]` (5 perbaikan) |
| `docs/tracker/INDEX_TRACKER.md` | entri #194 |
| `docs/tracker/logs/fix_hero_live_demo_klik_2026_11_23.md` | file ini |

## Verifikasi

- `tsc --noEmit`: **0 error**.
- `eslint src/components/landing/MagazineShowcase.tsx src/lib/constants.ts`: **bersih**.
- `vitest run src/components/landing/__tests__/magazine-showcase.test.tsx src/lib/constants.test.ts`: **21/21 PASS**.
- Jalur tap/backdrop membutuhkan WebGL nyata (jsdom tidak punya WebGL → komponen jatuh ke fallback), jadi diuji di browser: hasil di bagian berikut.

### Uji browser

Lingkungan: Chromium terpisah lewat `agent-browser` (bukan Chrome owner), dev server `localhost:3000`, viewport 1280×574, WebGL aktif (koridor 3D ter-render).

| Skenario | Hasil |
|---|---|
| Tap tunggal lembaran | overlay live muncul (`iframe` "Demo live: Spatial Gallery", tombol "Tutup demo live"), **bertahan >5 detik**, iframe `opacity: 1` setelah load |
| **Double tap 120 ms** (kasus v1.3.81) | overlay **tetap muncul dan bertahan >3 detik** — sebelumnya tidak pernah muncul |
| **Klik backdrop 750 ms setelah tap** (kasus "langsung tertutup") | overlay **bertahan** (sebelumnya tertutup) |
| **Tutup demo → klik lembaran 100 ms kemudian** (kasus susulan) | overlay **langsung terbuka lagi** — sebelumnya `iframe = 0` sampai klik kedua |
| **Klik lembaran lain saat animasi turun** | membuka lembaran yang benar di bawah kursor (log: `hit 11 → Demo live: Spatial Gallery`), bukan snap ke tetangga |
| Escape | menutup overlay (jumlah `iframe` → 0) |
| Tombol ✕ | menutup overlay |
| Klik backdrop setelah guard (≈2 dtk) | menutup overlay (perilaku tutup normal tidak rusak) |
| Drag koridor (tombol ditekan + geser 320 px) | **tidak** membuka overlay; setelah drag, klik lembaran tetap membuka |

Catatan: sempat terlihat `/preview/infinite-canvas` 500 ("Unexpected end of JSON input") di log dev server saat preload; dicek ulang ketiga `/preview/*` = **200**. Itu kegagalan kompilasi dev transien, bukan dari perubahan ini.

## Catatan untuk AI Berikutnya

- Jangan mengembalikan `releaseFocus()` pada tap lembaran yang sedang/sudah fokus. Penutupan hanya lewat backdrop (setelah guard), tombol ✕, atau Escape.
- **Jangan mengembalikan syarat `focus.index >= 0` sendirian di `onTap`.** Fase turun (`focus.target === 0`) harus tetap menerima tap baru; kalau tidak, klik pertama setelah menutup demo mati ~0,56 dtk (bug susulan yang sudah diperbaiki).
- Saat memulai fokus baru, `focus.fired` wajib di-reset ke `false`; kalau tidak, `onLive` tidak akan terpicu lagi pada lembaran yang sama.
- `TAP_GUARD_MS`/`focusStamp` sudah tidak ada — jangan dihidupkan lagi tanpa alasan; mekanismenya digantikan "tap fokus tidak menutup".
- `closeLive` guard 600 ms melindungi dari sisa gestur pembuka; jangan diturunkan.
- Pick fallback 3×3 tetap memakai depth-buffer, jadi lembaran terdepan yang menang (bukan snap ke lembaran sembarang). Kalau kelak perlu radius lebih besar, jangan menebak lembaran terdekat — risiko "klik A muncul B" (lihat v1.3.76).
- `TAP_MS = 600` masih membatasi: tap yang ditahan >600 ms tidak dianggap tap. Belum diubah karena bukan penyebab yang dilaporkan; pertimbangkan bila ada laporan "tap lama tidak membuka".
- **Sudah deploy ke produksi** (`npm run deploy`, 2026-11-24): pre-deploy gate lolos (compat audit 531 file 0 blocker, tsc 0 error, eslint bersih, vitest **1378/1378 PASS**), Worker `portfolio-os-template` version ID `84618ae9-97a4-4599-a61a-170bf828db9b`, `https://makeitbetter.my.id/api/health` → `version 1.3.94 / status ok / database connected`, `/api/os/version` → `1.3.94`.
- **Verifikasi ulang di produksi** (Chromium `agent-browser`, `https://makeitbetter.my.id`, setelah deploy): klik lembaran → overlay terbuka (`iframe = 1`); klik backdrop → tertutup (`0`); **klik lembaran lagi 1,2 dtk setelah tutup → langsung terbuka (`1`)** — kasus susulan owner tidak muncul lagi di produksi; Escape → tertutup (`0`).
