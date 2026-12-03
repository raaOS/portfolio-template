# Demo Keempat: Flipbook LeafThrough di `/preview/leafthrough` (v1.3.103, 2026-12-02)

## Laporan Owner

Owner ingin menambah demo keempat yang meniru 100% desain referensi `https://dmtrbrl.github.io/leafthrough/` (repo `dmtrbrl/leafthrough`, MIT) di `http://localhost:3000/preview/`. Isi majalah menyusul — yang dikejar sekarang adalah tampilan & perilakunya. Melanjutkan sesi agent sebelumnya yang berhenti saat halaman majalah tampil kosong.

## Akar Masalah Halaman Kosong

Artwork 12 halaman dibuat sebagai **SVG data-URI tanpa atribut `width`/`height`** (hanya `viewBox`). Browser memberi ukuran intrinsik 109×150, tetapi `texImage2D` WebGL menolaknya (`INVALID_VALUE`) sehingga `three.js` menampilkan lembar kertas kosong. Dibuktikan langsung di browser: SVG tanpa ukuran → `gl.getError() = 1281`; SVG dengan `width="1000" height="1377"` atau kanvas/PNG → `0`. Solusi akhir: pakai PNG bawaan demo upstream yang punya ukuran intrinsik.

## Perubahan

| File | Perubahan |
|---|---|
| `src/app/preview/leafthrough/page.tsx` | Route statis `/preview/leafthrough` (metadata + dynamic import komponen client). Route statis ini menang atas `/preview/[template]`, jadi tiga demo lama tidak berubah. |
| `src/components/templates/leafthrough/LeafThroughDemo.tsx` | Shell demo LeafThrough: header + navigasi framework, pembaca 3D, kontrol & indikator halaman, kartu tips, dialog View code, panel Customize. Indikator kini memakai `visiblePages` (`2–3 / 12` saat spread) seperti referensi; tips hilang setelah halaman berputar / panel dibuka; tombol Next nonaktif di halaman terakhir. |
| `src/components/templates/leafthrough/artwork.ts` | 12 halaman majalah dari `public/leafthrough/pages/*.png` + `alt`/`text` untuk screen reader (teks disalin dari `demo/pages.ts` upstream). |
| `src/components/templates/leafthrough/leafthrough.css` | Style terlingkup (header, stage, navigasi, tips, panel, dialog) + breakpoint 1100/900/640 px dan `prefers-reduced-motion`. |
| `src/components/templates/leafthrough/__tests__/LeafThroughDemo.test.tsx` | 3 test: render reader + kontrol, buka panel & kirim opsi `layout`, buka/tutup dialog View code. |
| `public/leafthrough/pages/*.png` | 12 artwork bawaan demo LeafThrough (6,4 MB total). |
| `public/leafthrough/LICENSE` | Teks MIT upstream (© 2026 Dmytro Barylo) sebagai atribusi. |
| `package.json` / `package-lock.json` | Tambah dependency `leafthrough@^0.1.8` (peer `three` sudah ada di repo). |
| `src/lib/constants.ts`, `CHANGELOG.md` | `APP_VERSION` → `1.3.103` + entri changelog. |
| `docs/tracker/INDEX_TRACKER.md` | Entri #203. |

## Keputusan

- **Bukan template jual.** Sesuai jawaban owner, demo ini mandiri: tidak masuk `src/lib/templates/registry.ts`, tidak tampil di katalog storefront, dan tidak menyentuh alur checkout/harga.
- **Artwork memakai aset bawaan upstream.** Owner memilih "Pakai artwork bawaan"; repo upstream berlisensi MIT sehingga isi repo (termasuk artwork) boleh dipakai dengan atribusi. Berkas disimpan lokal agar situs tidak bergantung ke GitHub Pages; ganti PNG-nya kapan saja saat konten final siap.

## Verifikasi

- `npx tsc --noEmit`: **0 error**.
- `npx eslint` (`page.tsx` + folder `leafthrough`): **0 error, 0 warning**.
- `npm test`: **160 file / 1389 test PASS**.
- Uji browser nyata (`localhost:3000`, 1280×720, in-app browser):
  - Cover tampil penuh, `Next` → spread 2–3 dengan indikator `2–3 / 12`, tips hilang otomatis.
  - Panel Customize terbuka/tertutup, slider & select mengirim `update()` tanpa error.
  - Halaman 12/12 tampil, tombol Next `disabled`.
  - Console: **0 error / 0 warning WebGL** (sebelumnya `texSubImage2D: bad image data` berulang).
  - `/preview/os-desktop`, `/preview/infinite-canvas`, `/preview/spatial-gallery`, `/preview/leafthrough` → HTTP **200**.

## Audit Paritas vs Referensi (2026-12-03)

Dibandingkan langsung di browser (dua tab, 1280×720, panel Customize dibuka di keduanya).

**Sudah sama:** artwork 12 halaman (berkas identik), flipbook 3D + paper grain/bayangan/curl (library sama), layout single→spread dengan breakpoint sama, indikator `1 / 12` → `2–3 / 12`, teks & perilaku kartu tips, posisi/lebar/tipografi header dan panel, tema warna kertas.

**Belum sama (dicatat sebagai backlog, menunggu keputusan owner):**

| Bagian | Referensi | Kita |
|---|---|---|
| Panel Customize | ±40 kontrol (Reading, Paper & print, Lighting, Page motion, Input, Accessibility, Developer tools + event log + copy options) | ±10 kontrol (layout, aspect, preload, paper on/off, shadow map, motion, keyboard, reset) |
| Menu framework | tautan ke halaman Vanilla/React/Vue/Svelte/Web Component/three.js | semua `#reader` |
| Logo brand | logo SVG LeafThrough | ikon daun lucide |
| View code | kode sesuai framework halaman | cuplikan React |
| Default keyboard | `global` | `true (on focus)` |
| Detail | reset ↺ per field, jumlah halaman 12/28/7/2, artwork "URLs, one broken", URL query | belum ada |

## Sisa / Belum

- **Belum di-deploy** (produksi masih `1.3.100`); menunggu perintah owner.
- Uji viewport HP belum lewat emulator: breakpoint 900/640 px sudah ditulis, tetapi verifikasi visual mobile masih manual.
- Panel Customize sengaja berisi subset kontrol referensi (layout, aspect, preload, paper, shadow, motion, keyboard, reset) — belum semua opsi dev-panel upstream.
