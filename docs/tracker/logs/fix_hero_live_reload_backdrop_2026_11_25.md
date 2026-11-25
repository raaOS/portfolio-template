# Bug: Hero Butuh 2–3 Klik — Demo Live Memuat Ulang & Backdrop Menutup Saat Loading (v1.3.96, 2026-11-25)

## Laporan Owner

> "butuh berkali-2 klik" sebelum demo template benar-benar terbuka; klik pertama sempat mengangkat lembaran lalu seolah kembali ke tumpukan.

Lanjutan dari v1.3.94 (tap/guard/pick) dan v1.3.95 (pecah 5 modul). Owner meminta **analisis dulu, jangan ubah logika**; setelah akar terukur, owner memilih perbaikan **A — blokir backdrop saat loading + satukan iframe preload/live**.

## Diagnosis (diukur di browser, build produksi lokal)

Alat: Chromium via `browse`, build `npx next build` + `npx next start -p 3100`, viewport 1264×771, tab visible. Instrumentasi sementara `console.warn('[mag]', ...)` dipasang di `MagazineScene.ts` + `MagazineShowcase.tsx`, lalu **dihapus kembali** sebelum commit.

| Waktu | Kejadian terukur |
|---|---|
| 0 ms | `pointerdown` → kartu terdeteksi (`hit: 9`) |
| ~0 ms | `onTap` → `onFocusStart` → iframe preload mulai |
| 0–560 ms | lembaran naik (`focus.t` 0 → 1, `viewDuration` 0,56 dtk) |
| ~560 ms | `liveFire` → `onLive` → overlay live terpasang |
| ~1.500 ms | iframe live baru `opacity: 1` (demo terlihat) — versi lama |

Temuan:

1. **Klik pertama selalu berhasil.** Bukan tap yang tidak terbaca.
2. **Overlay tidak pernah menutup sendiri.** Diamati 32 dtk tanpa input: tidak ada `releaseFocus`/`clearFocus`/`onLiveEnd`.
3. **Iframe live memuat ulang.** Iframe preload dibuang tepat saat `onLive`; `onLive` juga me-reset `liveReady` ke `false` padahal preload sudah `onLoad`. Akibatnya poster + pil "Memuat demo live…" tampil lagi ±1 dtk (lebih lama saat cold).
4. **Backdrop aktif selama poster tampil.** Frame live selalu di tengah layar; klik ulang di posisi kartu asal jatuh ke backdrop (`onClick={closeLive}`). Guard tutup hanya 600 ms sejak `onLive`, jadi klik kedua pada ~1,2 dtk lolos dan **menutup** overlay. Inilah "kembali ke tumpukan"; klik ketiga membuka lagi dan iframe sudah ter-cache → "baru mau".
5. **Bukan regresi refactor v1.3.95.** Blok interaksi yang dipindah identik dengan v1.3.94 (5/5 blok byte-identik); produksi saat itu masih 1.3.94.

## Perbaikan

| File | Perubahan |
|---|---|
| `src/components/landing/MagazineShowcase.tsx` | **Satu iframe untuk preload + live**: blok `{preloadingIndex !== null && !live && <iframe …>}` dan blok `{live && …}` digabung menjadi satu blok `{(live \|\| preloadingIndex !== null) && …}`; elemen & iframe dipertahankan saat lembaran naik (hanya kontainer berubah dari 1×1 transparan ke rect live). `onLive` **tidak lagi** me-reset `liveReady`; `onFocusStart` yang me-reset (setiap tap memasang iframe baru). **Backdrop** hanya menutup bila `liveReady`; ✕/Esc tetap menutup kapan saja. Iframe preload `tabIndex={-1}` + `aria-hidden`, dilepas saat live. Lembaran tanpa `previewUrl` tidak memasang iframe `src=""`. `liveImage`/`liveIndexRef` yang jadi tidak terpakai dihapus. |
| `src/lib/constants.ts` | `APP_VERSION` 1.3.95 → **1.3.96** |
| `CHANGELOG.md` | entri `[1.3.96]` |
| `docs/tracker/INDEX_TRACKER.md` | entri #196 |
| `docs/tracker/logs/fix_hero_live_reload_backdrop_2026_11_25.md` | file ini |

## Verifikasi

**Gate:** `tsc --noEmit` 0 error; `eslint src` bersih; `vitest run` **158 file / 1.378 test PASS**.

**Chromium, build produksi lokal (1264×771):**

- Probe 50 ms di halaman: preload muncul **254 ms** setelah klik (1×1, `aria-hidden`, opacity 0, pil memuat); live **862 ms** — pada sampel live pertama iframe sudah `opacity: 1`, `aria-hidden` hilang, pil hilang. Jadi demo sudah terlihat tepat saat overlay muncul (warm/cached).
- `performance.timeOrigin` dokumen iframe **sama** dari preload sampai live; `document.querySelectorAll("iframe").length` maksimum **1** → tidak ada muat ulang/remount.
- **Proxy delay 4 dtk** untuk `/preview/*` (`localhost:3101` → `3100`): saat live tetapi iframe masih `opacity: 0` + pil "Memuat demo live…", klik backdrop **tidak menutup** (`live: true`, frame 915×572 tetap ada). Setelah iframe `onLoad` (`opacity: 1`, pil hilang), klik backdrop menutup normal.
- Klik di dalam iframe demo → overlay tetap terbuka.
- Tombol ✕ (`button[aria-label="Tutup demo live"]`) → tertutup; Escape → tertutup.
- Klik lembaran segera setelah tutup (saat animasi turun) → langsung terbuka lagi (perilaku v1.3.94 tetap aman).
- Semua tab uji ditutup; server lokal, proxy, dan slow-server dimatikan.

## Status

- **Sudah deploy produksi 2026-11-25** (`npm run deploy`, exit 0). Pre-deploy gates lolos: compat audit 0 blocker, `tsc` 0, `eslint src` bersih, `vitest` **158 file / 1.378 test PASS**. Worker version **`5584ec88-38e0-4b6e-8124-be565d023be9`** (`portfolio-os-template`).
- Verifikasi produksi `https://makeitbetter.my.id`: `GET /api/health` → `version: "1.3.96"`, `database: "connected"`; `GET /api/os/version` → `1.3.96`; homepage 200.
- Uji browser produksi (Chromium, 1264×771): satu klik lembaran → overlay live + iframe `opacity: 1` tanpa pil memuat (`/preview/os-desktop`), bertahan >3 dtk; Esc menutup; klik lagi membuka lagi dengan demo langsung siap; Esc menutup. (Deploy ini sekaligus membawa refactor v1.3.95 yang sebelumnya belum terpasang.)
- Tidak ada perubahan route/API/D1.
