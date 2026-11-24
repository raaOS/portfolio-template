# Refactor: `MagazineShowcase.tsx` Dipecah Menjadi 5 Modul (v1.3.95, 2026-11-25)

## Latar Belakang

`src/components/landing/MagazineShowcase.tsx` tumbuh sampai **2.012 baris** (70.694 byte) — satu file berisi konstanta, tipe, helper murni, 5 shader GLSL, atlas tekstur, mesin 3D 800+ baris, dan komponen React. Owner bertanya apakah bisa dipecah; keputusan owner: **pecah aman 4 modul** (helper/konstanta, shader, atlas, kelas scene) lalu komponen tinggal di file aslinya.

Aturan yang dipegang: **tanpa perubahan logika**. Kode dipindah apa adanya (bukan ditulis ulang), `MagazineScene` tetap satu kelas utuh karena ~15 field dipakai bersama di 25+ handler (pola sama seperti core terproteksi AGENTS.md §3a), dan `MagazineShowcase.tsx` tetap mengekspor API publik yang sama supaya `LandingPage.tsx` + unit test tidak berubah.

## Struktur Baru

| File | Baris | Isi |
|---|---|---|
| `src/components/landing/magazine/magazineConfig.ts` | 255 | Konstanta (`DEFAULTS`, `TAP_SLOP`, `CELL_MAX`, …), tipe (`MagazineImage`, `Config`, …), helper murni (`clamp`, `srcOf`, `previewUrlOf`, `previewVideoOf`, `templateIdOf`, `videoSlotIndices`, `makeConfig`, `settingsFor`, …) |
| `src/components/landing/magazine/magazineShaders.ts` | 233 | `PAGE_VERTEX/FRAGMENT`, `PICK_FRAGMENT`, `VIDEO_VERTEX/FRAGMENT` |
| `src/components/landing/magazine/magazineAtlas.ts` | 146 | `Cell`/`Atlas`, `loadImage`, `drawPlaceholder`, `buildAtlas`, `blankTexture` |
| `src/components/landing/magazine/MagazineScene.ts` | 868 | Kelas `MagazineScene` utuh (render loop, fokus/live, pointer/wheel/keys, lapisan video) |
| `src/components/landing/MagazineShowcase.tsx` | 597 | Komponen React + `FallbackGrid` + overlay live + re-export API publik |

Dependensi satu arah, tanpa siklus: `magazineShaders` → `magazineConfig`, `magazineAtlas` → `magazineConfig`, `MagazineScene` → ketiganya, `MagazineShowcase` → semuanya.

Re-export yang dipertahankan (dipakai `__tests__/magazine-showcase.test.tsx`): `MagazineImage`, `MagazineShowcaseProps`, `sameOriginMediaUrl`, `previewVideoOf`, `templateIdOf`, `videoSlotIndices`, default export.

## Bukti Tidak Ada Perubahan Logika

Skrip verifikasi membandingkan setiap blok hasil pindahan dengan potongan aslinya dari `git show HEAD:...` (hanya `export ` yang ditambahkan):

```
config: IDENTIK (8954 char)
shaders: IDENTIK (6055 char)
atlas: IDENTIK (4146 char)
scene: IDENTIK (28367 char)
component: IDENTIK (17619 char)
```

## Gate

- `npx tsc --noEmit` → **0 error**.
- `npx eslint` pada kelima file → **bersih** (0 error, 0 warning setelah 2 import tak terpakai dihapus).
- `npx vitest run src/components/landing/__tests__/magazine-showcase.test.tsx src/lib/constants.test.ts` → **21/21 PASS** (6 di antaranya `constants`, setelah versi dinaikkan ke 1.3.95).

### Uji browser (Chromium, localhost:3000, 1920×911)

| Skenario | Hasil |
|---|---|
| Klik lembaran | demo live terbuka, `iframe = 1`, judul `Demo live: Spatial Gallery` |
| Tombol ✕ | tertutup, `iframe = 0` |
| **Klik lembaran segera setelah tutup** (animasi turun masih jalan) | **langsung terbuka lagi**, `iframe = 1` — perbaikan v1.3.94 tidak rusak |
| Klik backdrop (di luar frame, setelah guard 600 ms) | tertutup, `iframe = 0` |
| Escape | tertutup, `iframe = 0` |

## Catatan untuk AI Berikutnya

- Jangan menggabungkan kembali kelima file ini menjadi satu; batas bloknya sudah stabil dan sesuai tanggung jawab.
- `MagazineScene.ts` **jangan dipecah isinya** (mis. hook per fitur): field `focus`/`tap`/`drag`/`scroll`/`video*` saling terkait antar handler, dan bug v1.3.94 lahir justru dari interaksi `onPointerDown` ↔ `onTap`.
- Menambah konstanta/tipe baru untuk koridor → `magazineConfig.ts`; shader baru → `magazineShaders.ts`; helper gambar → `magazineAtlas.ts`.
- Kalau ada import dari luar yang butuh simbol publik, tambahkan ke re-export di `MagazineShowcase.tsx` agar jalur impor lama tetap hidup.
- Version bump ke **1.3.95** (bukan 1.3.94) supaya portal menampilkan catatan struktur ini; **belum di-deploy** saat log ditulis.
