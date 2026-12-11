# Hero: Demo Live "Muncul–Berkedip–Kembali ke Tumpukan" di Cold Browser (v1.4.4, 2026-12-11)

## Laporan Owner

> "Tumpukan template demo ketika diklik pas awal/cold browser — tidak langsung live; muncul dan berkedip lalu kembali ke tumpukan."

## Diagnosis (terukur, bukan dugaan)

Pengujian produksi dengan Playwright (konteks cold, viewport 1440×900, CPU 4× + jaringan 2 Mbps):

| Skenario | Hasil |
|---|---|
| Satu klik pada lembaran (cold, tanpa interaksi lanjutan, 8 dtk) | live terbuka dan **tidak menutup sendiri** (`closes: 0`) |
| Klik sapuan berulang saat rise/loading | live tetap terbuka (guard 600 ms bekerja) |
| Kode `MagazineShowcase`/`MagazineScene` | **tidak ada timer/auto-close**; live hanya tertutup oleh ✕, Esc, atau klik backdrop setelah `demoReady` + 600 ms |

Kesimpulan: perilaku "kembali ke tumpukan" bukan auto-close, melainkan kombinasi:

1. **Rise 0,43 dtk tanpa umpan balik** (`viewDuration = 1,6 − speed 9×0,13`) → pengunjung mengetuk lagi. Klik kedua setelah overlay terbuka yang mendarat di **area luar frame terangkat** (frame hanya 80%×80% di tengah) langsung menutup demo.
2. **Cold browser = iframe memuat ulang dari nol.** Preload hangat hanya 1 iframe (lembaran terdepan, mulai ±1 dtk). Klik lembaran lain mengganti `src` → overlay menampilkan frame hitam + "Memuat demo live…" selama detik-an; terlihat seperti kedipan/gagal.
3. **Esc global** menutup live dari mana pun — termasuk saat Esc dipakai menutup bubble UI browser (screenshot owner memperlihatkan bubble "Diterjemahkan ke Indonesia").
4. **Auto-translate Chrome** memutasi DOM text node; re-render React tepat saat `setLive` bisa gagal `removeChild`/hidrasi → subtree hero di-remount dan demo hilang. Hanya terjadi di kunjungan pertama (cold) saat translate aktif.

## Perbaikan (v1.4.4)

| File | Perubahan |
|---|---|
| `src/app/layout.tsx` | `<meta name="google" content="notranslate">` + `translate="no"` pada `<html>` — hentikan mutasi DOM oleh Google Translate. |
| `src/components/landing/magazine/magazineConfig.ts` | Konstanta baru `LIVE_CLOSE_GUARD_MS = 600`, `LIVE_VISIBLE_GUARD_MS = 1500`. |
| `src/components/landing/MagazineShowcase.tsx` | State `arming` → pil "Menyiapkan demo live…" sejak tap (`onFocusStart`); `demoReadyAt` + `demoReadyRef`; `canDismissLive()` (demoReady + 600 ms + terlihat ≥1,5 dtk) dipakai `closeLive(true)` dan predikat Esc; `aria-hidden` dilepas saat arming. |
| `src/components/landing/magazine/MagazineScene.ts` | Properti `canReleaseForEscape` — `onKeyDown` menghormati guard portal sebelum `releaseFocus()`. |
| `src/components/landing/__tests__/magazine-showcase.test.tsx` | 3 test regresi: nilai guard, wiring backdrop/Esc + teks arming, `notranslate` di layout. |

## Verifikasi

- `tsc --noEmit`: **0 error**.
- `eslint src`: **0 error**.
- `vitest run`: **175 file / 1462 test PASS**.
- Rencana uji produksi setelah deploy: klik pertama cold → overlay terbuka 1×, tidak menutup saat klik panik/Esc dini; ✕ tetap menutup; 0 console error.
