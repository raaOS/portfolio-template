# Audit: kerja OpenCode sesi bug hero spiral + homepage single-page

- **Tanggal:** 2026-12-25
- **Status:** Audit selesai. Kode tidak diubah.
- **Sumber:** ekspor sesi OpenCode `ses_d574c50c9ffeDiqenvai3TSvtc` + verifikasi runtime lokal.

## Yang dicek

Sesi OpenCode 2026-12-24: fix CSRF hero (v1.6.27, sudah deploy), lalu homepage single-page (`83d3de0`). Produksi masih `1.6.27` dan HTML produksi belum memuat `sp-single-page`. Lokal `http://localhost:3000/` sudah single-page, hero `spiral`.

## Terverifikasi runtime lokal

- Hero Spiral WebGL tampil; wheel/panah menggeser lorong; `scrollY` tetap 0.
- Pil bawah 4 section + CTA Pesan; panel Jaminan/Performa/FAQ/Workspace terbuka; hanya section aktif yang tampil; FAQ bisa di-scroll sampai footer + CTA.
- Esc, tombol tutup, dan Back menutup panel; URL kembali `/`.
- Deep-link `?panel=workspace` membuka panel setelah hydrate.
- HP 390×844: WebGL spiral, pil ikon saja, panel bottom sheet.
- Landscape 844×390: lorong + pil tetap tampil.
- `/checkout` bisa di-scroll; class `sp-home-locked` dilepas saat meninggalkan homepage.
- `getWritableCsrfToken()` baca cookie segar, tanpa cache modul.
- `vitest` `landing-a11y` + `spiral-hero` + `client-csrf`: 3 file / 15 test PASS.

## Temuan

- Overlay Next.js dev: `Runtime TimeoutError: Transition was aborted because of timeout in DOM update` saat buka/tutup panel (`history.pushState` / Back). Panel tetap berfungsi. Belum dicek di production build.
- Tes `landing-a11y` membuka panel Performa lalu menekan tab Workspace/FAQ; di browser nyata section itu `display: none`. Tes lulus karena jsdom tidak menerapkan CSS itu.
- `CHANGELOG.md` / `APP_VERSION` masih 1.6.27; single-page belum dirilis dan belum di-deploy.
- Hero gaya `stack` tidak diuji ulang di sesi ini (D1 lokal sedang `spiral`).
- Sentuhan jari sungguhan di HP fisik tidak diuji; yang dicek viewport + mouse/keyboard.

## Tidak dikerjakan

Tidak ada perbaikan kode. Menunggu keputusan owner.
