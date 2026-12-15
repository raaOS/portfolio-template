# Infinite Canvas Demo Polish — Identitas, Kartu, Peta Mini, Dock Ikon (v1.4.6)

**Tanggal:** 2026-12-13
**Status:** ✅ Selesai & terverifikasi lokal — `tsc` 0, `eslint src` 0, **175 file / 1462 test PASS**, screenshot Playwright 1440×900 + 390×844 bersih. **Belum commit, belum deploy.**

## Permintaan owner

> "aku ingin mempercantik masing-masing template demo, kecuali mac os, dimulai dari infinite canvas? ada ide"

Owner memilih **Full polish canvas** dan dock **ikon saja + tooltip**. Template macOS (`os-desktop`) tidak disentuh.

## Akar masalah yang ditemukan (bukan sekadar kosmetik)

1. **Preview demo tampak kosong.** `InfiniteCanvasRenderer` membaca `about.desktopPreferences.iconPositions` dari D1; data owner berisi koordinat liar (x ≈ 3400, y ≈ 1200) sehingga hanya 1–3 kartu berada di viewport. Preview publik kini memakai formasi kanonis lewat prop `ignoreSavedPositions` (site klien tetap menghormati posisi tersimpan).
2. **Kartu tidak terpusat pada koordinatnya.** Inline `transform: rotate(...)` menimpa kelas `-translate-x-1/2 -translate-y-1/2`, jadi setiap kartu bergeser setengah lebar/tinggi. Translasi dipindah ke inline transform.
3. **Kelas Tailwind tidak valid** (tidak menghasilkan CSS): `border-neutral-250` (border pill hilang di light mode), `top-18`, `w-76`, `w-84`, `backdrop-blur-xs`, `transition-transform.5`.
4. **Aturan global `button { min-width/height: 44px }`** memperbesar titik mini-map menjadi 44 px. Titik kini 24 px hit target dengan dot 8 px (WCAG 2.5.8 AA).
5. **Mobile bertumpuk:** language switch tertutup pill zoom; mini-map menimpa dock dan hint.
6. **Pola anti-slop di drawer:** hero card gradient emerald + ikon dalam kotak berwarna, backdrop `div onClick`, tanpa semantik dialog/focus trap/scroll lock.

## Perubahan

### Baru
- `src/components/templates/infinite-canvas/components/CanvasCenterpiece.tsx` — nama, peran, status ketersediaan di pusat kanvas; teks kosong jujur saat belum ada karya.
- `src/components/templates/infinite-canvas/components/CanvasMiniMap.tsx` — peta posisi 10 karya + kotak viewport; setiap titik `<button>` (bisa keyboard) dengan target 24 px; klik melompat lewat `panTo`.
- `src/components/templates/infinite-canvas/hooks/useModalA11y.ts` — scroll-lock body, fokus awal, jebakan Tab, pemulihan fokus.

### Diubah
- `InfiniteCanvasRenderer.tsx` — centerpiece, mini-map, hint "Drag untuk jelajah · Scroll untuk zoom" (hilang setelah interaksi), prop `ignoreSavedPositions`, perbaikan transform, posisi North/South tengah ±740 → ±620 agar semua karya minimal terlihat sebagian, filter peran generik ("portfolio/portofolio"), perbaikan responsif language switch.
- `CanvasProject.tsx` — caption judul + tipe/tahun selalu terlihat, shadow/hairline + lift 2 px saat hover (tanpa scale), skeleton netral, state error "Media tidak tersedia", focus ring, perbaikan `w-76/w-84`.
- `CanvasDock.tsx` — ikon glyph Lucide + tooltip hover/focus, target 44 px, `aria-pressed`, focus ring. Label aksesibel tidak berubah.
- `CanvasLeftDrawer.tsx` / `CanvasProjectSlideOver.tsx` — `role="dialog"`, `aria-modal`, focus trap, scroll lock; backdrop jadi `<button>` inert (`tabIndex=-1`); hero WhatsApp gradient + kotak ikon berwarna dihapus; `transition-transform.5` diperbaiki.
- `CanvasControls.tsx` — border `neutral-250` diperbaiki, focus-visible semua tombol.
- `src/app/preview/[template]/page.tsx` — preview `infinite-canvas` memakai `ignoreSavedPositions`.
- `src/components/templates/infinite-canvas/__tests__/InfiniteCanvasRenderer.test.tsx` — +1 test centerpiece + mini-map (13 → 14).

## Bukti visual (Playwright)

- Desktop 1440×900: 6 kartu utama + 4 kartu "mengintip" di tepi, identitas center, dock ikon, mini-map.
- Mobile 390×844: language switch di bawah pill zoom, mini-map di atas hint/dock, tanpa tumpang tindih.
- Drawer About & slide-over proyek tampil normal; tidak ada page error. Sisa 404 hanya video demo yang memang tidak ada di `public/` lokal (di produksi dilayani R2).

## Catatan / handoff

- Posisi kanonis hanya untuk **preview publik**. Homepage deployment klien tetap memakai posisi tersimpan; bila owner ingin homepage demo ikut kanonis, perlu keputusan terpisah.
- `os-desktop`, `spatial-gallery`, dan `leafthrough` belum disentuh — kandidat berikutnya sesuai urutan permintaan owner.
- Deploy menunggu izin owner.
