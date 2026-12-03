# Spatial Gallery: Grid Latar Fullscreen & Background Hitam (v1.3.102, 2026-12-02)

## Laporan Owner

Pada `/preview/spatial-gallery`, grid garis tidak memenuhi layar kanan-kiri (terpotong di batas kotak 18×18) dan diminta agar grid memenuhi seluruh layar dengan background hitam murni.

## Perubahan

| File | Perubahan |
|---|---|
| `src/components/templates/spatial-gallery/SpatialScene.tsx` | `GridPlane` kini menskalakan plane secara dinamis mengikuti `size.width / size.height` (`GRID_VISIBLE_H * 1.15 * aspect`) dengan uniform `uAspect` pada fragment shader agar sel grid tetap persegi dan menutupi penuh tepi kiri-kanan maupun atas-bawah di rasio layar apa pun; `<color attach="background" />` diubah dari `#050510` ke `#000000`. |
| `src/components/templates/spatial-gallery/SpatialProjectModal.tsx` | Hapus kelas `dark` dan `dark:bg-black` agar jendela pop-up detail project memakai tema terang (`bg-white text-gray-900`) beserta tombol tutup light mode. |
| `src/components/templates/spatial-gallery/__tests__/SpatialProjectModal.test.tsx` | Tambah test regresi bahwa dialog tidak memakai kelas `dark`. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Naikkan `APP_VERSION` `1.3.101 → 1.3.102` dan tambahkan entri `[1.3.102]`. |
| `docs/tracker/INDEX_TRACKER.md` | Entri #202. |

## Verifikasi

- `npx tsc --noEmit`: **0 error**.
- `npx eslint` (`SpatialScene.tsx`, `constants.ts`): **0 error, 0 warning**.
- `npx vitest run` (`constants.test.ts`, `SpatialProjectModal.test.tsx`, `SpatialInfoOverlay.test.tsx`): **PASS**.
- Belum di-deploy ke Cloudflare Workers produksi (produksi masih `1.3.101`).
