# Hero Storefront: LeafThrough Masuk Tumpukan + Slot Video Hero (v1.3.104, 2026-12-03)

## Permintaan Owner

> "Masukan demo `/preview/leafthrough` ke halaman utama ke dalam tumpukan gambar, dan sekalian rekam live demo LeafThrough untuk dijadikan video hero biar aku upload manual video hero LeafThrough sendiri."

## Keputusan

- LeafThrough masuk koridor hero sebagai **demo pameran**, bukan produk. Tidak didaftarkan di `src/lib/templates/registry.ts`, tidak muncul di `/checkout`, tidak mengubah alur jualan.
- Tombol **"Pesan"** di overlay demo live disembunyikan untuk lembaran `orderable: false` — tanpa ini tautan `/checkout?template=leafthrough` akan diam-diam memilih template pertama (id tak dikenal jatuh ke default).
- Slot Video Hero baru `leafthrough` ditambahkan supaya owner bisa upload rekaman sendiri lewat panel admin (bukan diedit manual di D1).

## Perubahan Kode

| Berkas | Perubahan |
|---|---|
| `src/components/landing/templates.ts` | Entri keempat `leafthrough` (nama, subtitle, deskripsi, 4 fitur, `previewUrl`, `screenshot`, `orderable: false`) + field `orderable?: boolean` di `TemplateItem`. |
| `src/components/landing/LandingPage.tsx` | Meneruskan `orderable: tpl.orderable` ke `MagazineShowcase`. |
| `src/components/landing/magazine/magazineConfig.ts` | `MagazineImage.orderable?: boolean` (default = boleh dipesan). |
| `src/components/landing/MagazineShowcase.tsx` | Tautan "Pesan" dirender hanya bila `img.orderable !== false`. |
| `src/lib/services/heroVideoService.ts` | `HERO_VIDEO_SLOTS` + `leafthrough`. |
| `src/app/admin/desktop/panels/HeroVideosPanel.tsx` | Label slot `leafthrough: 'LeafThrough'` (panel otomatis menampilkan slot dari label). |
| `public/landing/leafthrough.webp` | Tangkapan layar baru 1280×800 (spread halaman 2–3), 41 KB. |
| `src/components/landing/__tests__/magazine-orderable.test.tsx` | Test baru (2 kasus): LeafThrough live tanpa "Pesan"; template jual tetap punya "Pesan" ke `/checkout?template=os-desktop`. |
| `src/lib/services/heroVideoService.test.ts` | Test `isHeroVideoSlot('leafthrough')`. |

## Aset Rekaman

Rekaman dibuat dengan Playwright (`recordVideo` 1440×900, 25 fps) lalu di-encode H.264:

- Sumber: `scratch/leafthrough/video/*.webm` (14,7 dtk, VP8).
- Hasil: `UPLOAD SEMENTARA/leafthrough-hero.mp4` — **1440×900, 10,92 dtk, 866 KB**, H.264 High, `yuv420p`, faststart, tanpa audio.
- Pemotongan awal 3,8 dtk membuang fase memuat; urutan akhir: cover (1,1 dtk) → spread 2–3 → spread 4–5 → balik → spread 2–3 → balik → cover, sehingga frame awal dan akhir sama (loop menyambung).
- Folder `UPLOAD SEMENTARA/` sudah di-`.gitignore` (staging upload, tidak ikut repo). Owner upload lewat **Admin → Video Hero → LeafThrough**; panel mengompres ulang ke 720p + membuat poster otomatis.

## Verifikasi

- `npx tsc --noEmit` → 0 error.
- `npx eslint` pada 6 berkas berubah → 0 error/0 warning.
- `npx vitest run` (3 berkas terkait) → 45 test PASS; suite penuh dijalankan sebelum commit.
- Browser nyata (Playwright, Chromium 1280×800, dev server `localhost:3000`): tumpukan hero menampilkan 4 lembaran; halaman LeafThrough (spread "Inside this issue" / "A page in motion") terlihat di koridor; 0 console/page error.
- `public/landing/leafthrough.webp` disajikan 200 (dipakai atlas hero).

## Catatan / Sisa

- Uji klik live pada lembaran LeafThrough di koridor belum berhasil dipicu otomatis: `MagazineScene.onWheel` sengaja mengabaikan scroll saat ada lembaran terfokus (`focus.index >= 0`), sehingga skrip tidak bisa memutar koridor sampai lembaran LeafThrough berada di depan. Perilaku "tanpa tombol Pesan" sudah dikunci lewat unit test (`magazine-orderable.test.tsx`) yang memanggil `onLive` langsung.
- Video contoh belum diupload ke R2/D1 (menunggu owner). Selama slot kosong, lembaran LeafThrough memakai gambar statis `leafthrough.webp`.
- Belum di-deploy.
