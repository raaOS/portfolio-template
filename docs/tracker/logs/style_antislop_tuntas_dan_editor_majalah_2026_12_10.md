# Sapuan Anti-Slop Tuntas + Kontrol Editor Majalah (2026-12-10)

> **Status:** ✅ Selesai & terverifikasi (`tsc` 0, `eslint` 0, vitest **175/175 file** PASS, `npm run build` exit 0) — **belum deploy**
> **Tipe:** UI/UX polish (bukan fitur bisnis, tanpa dependency baru, tanpa bump versi)
> **Commit:** `edc1bce` (editor majalah), `097b682` (sapuan anti-slop)

---

## 1. Latar belakang

Melanjutkan sesi `unslop-anything` yang terpotong di OpenCode (commit `55a0d41`) dan menuntaskan kerja `magazine-editor` yang masih uncommitted di repo.

## 2. Sapuan anti-slop

Sumber: `node ~/.agents/skills/unslop-anything/scripts/detect.js src --json`, ditriase sesuai `docs/agent-context/11_UI_UX_DESIGN_RULES.md` §5 (hit ≠ temuan).

| Tahap | Temuan | File |
|---|---|---|
| Awal | 713 | 197 |
| Akhir | **540** | 169 |

Yang diperbaiki (in-scope saja):
- `transition-all` → `transition`; bar progres memakai `transition-[width]`; grid-expand `transition-[grid-template-rows,opacity]`; inline `transition: all` diganti properti spesifik.
- Animasi masuk diberi `motion-reduce:animate-none`; `animate-pulse` dekoratif dihapus (skeleton & indikator loading dipertahankan); `animate-ping`/`animate-bounce-short` dihapus.
- `hover:scale-*` / `group-hover:scale-*` / `hover:-translate-y-*` dihapus; glow shadow berwarna → `shadow-sm`; kotak ikon berwarna → glyph polos (10 wrapper `<div>`); blob dekoratif dihapus.
- Emoji pada copy UI dihapus (help modal, section error, wizard R2, version guard, form komentar, toast); panah `→` di label tombol dihapus.
- `via.placeholder.com` di kartu project admin diganti SVG data-URI lokal.
- CSS landing: `:focus-visible` ditambahkan pada selector yang sebelumnya hover-only; transform translateY pada hover tombol dihapus.

**Zona off-limits tidak disentuh.** Script normalisasi sempat ikut menyentuh `src/components/os/**` dan `src/app/admin/desktop/**` (20 `transition-all` + 6 `hover-scale`), lalu **dikembalikan ke HEAD** — sisa temuan di zona itu (30 + 30 `tracked-caps`, 28 `status-dot`, 20 `transition-all`, dll.) dibiarkan.

Sisa in-scope yang **sengaja dibiarkan** (tertriase): `tracked-caps-label` 199 (Accepted), `sparkle-icon` 48 (penanda fitur AI), `emoji-icon` 34 (konten kamus/balasan chat/email), `status-dot` 28 (indikator status nyata), `clickable-div` 21 (backdrop modal + `stopPropagation`), `icon-tile` 18 (tombol aksi), `animate-layout` 13 (bar progres), `decorative-pulse` 8 (skeleton), `placeholder-content` 6 (default mapper data, tidak diubah agar data flow utuh).

## 3. Editor majalah

- `SlidingSegmented.tsx` — segmented control dengan indikator geser (tab Halaman/Layer, latar halaman), `role="group"` + `aria-pressed`.
- `SmoothSelect.tsx` — combobox menu beranimasi dengan keyboard Arrow/Home/End/Enter/Escape, `aria-activedescendant`, focus kembali ke trigger.
- Menggantikan `<select>` native (Target Navigasi Header) dan segmented manual di sidebar kiri.
- Test `MagazineEditor.test.tsx` disesuaikan ke alur combobox (`getByRole('combobox')` → `getByRole('option')`).

## 4. Verifikasi

- `npx tsc --noEmit` → 0 error
- `npx eslint src` → 0 warning/error
- `npx vitest run` → **175/175 file test PASS**
- `npm run build` → exit 0, `BUILD_ID RLY6S6iK8aeC2GJL6wITT`
- Tidak diverifikasi: tampilan di browser (light/dark, 375/1280, 200% zoom) dan screenshot before/after — belum dijalankan.

## 5. Sisa

- Review visual manual di browser sebelum deploy.
- Deploy tetap menunggu perintah owner (produksi 1.4.1, kode lokal 1.4.2).
