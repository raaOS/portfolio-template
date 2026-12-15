# Infinite Canvas — Centerpiece Gaya Struk Editorial (v1.5.2)

**Tanggal:** 2026-12-14
**Status:** ✅ Selesai, dipindahkan ke repo utama (`tamplate-portofolio`), & terverifikasi penuh — **Belum commit, belum deploy.**
**Riwayat worktree:** Awalnya dikerjakan di `C:\Users\USER\.local\share\opencode\worktree\91c32c\sunny-knight` (OpenCode), lalu v1.5.1 + v1.5.2 disinkronkan ke repo utama `C:\Users\USER\Documents\tamplate-portofolio` (dengan tetap mempertahankan perbaikan `getPublishedCanvasSafe` di `src/app/preview/[template]/page.tsx`).

## Permintaan owner

> "lakukan ide kamu, letaknya di halaman utama halaman infinite canvas di center."

Melanjutkan analisa poster "at dawn × Printemps": struk belanja editorial dengan wordmark besar, line items, total, alamat, dan monogram. Ide yang sama diterapkan ke centerpiece kanvas, menggantikan nama + bio polos.

## Hasil

`CanvasCenterpiece` dirombak menjadi kartu struk kertas hangat (`#f4f0e6`):

1. **Tepi bergerigi** atas/bawah via CSS mask `radial-gradient` — bukan gambar/aset baru.
2. **Co-brand kecil** `*** ... ***`: `role × nama` bila ada role; fallback `SELECTED WORKS` / `KARYA PILIHAN`.
3. **Wordmark nama** besar, lowercase, tracking rapat.
4. **Status ketersediaan** dengan dot + teks (bukan warna saja).
5. **Line items tools** dari `hardSkills` aktif (maks 3) + nomor urut.
6. **Nomor struk** `NO. 0NN` dari jumlah karya, **TOTAL N KARYA/WORKS** dari jumlah project.
7. **Instruksi** `** OPEN A WORK **` + `click a card · drag canvas` (bukan tombol palsu).
8. **Lokasi/email** dari `contact.info`, **monogram inisial** dari nama.

## Sumber data (tanpa angka karangan)

| Elemen | Sumber runtime |
|---|---|
| Nama/wordmark | `data.site.title` |
| Co-brand/role | `about.hero.title` / `about.professional.motto.badge` lewat `profileRole` |
| Status | `about.hero.availability.status/text` |
| Tools | `data.hardSkills` (`isActive !== false`, 3 teratas) |
| Nomor & total | `data.projects.length` |
| Kontak | `contact.info.email` + `contact.info.address` |
| Monogram | inisial dari nama |

Tidak ada endpoint, tabel, atau field schema baru.

## Perilaku kanvas

- Kertas memakai `pointer-events-auto`: klik di atas struk **tidak menembus** ke kartu yang tertutup.
- Karena tidak punya handler sendiri, pointer/wheel tetap bubble ke root kanvas — drag, pan, dan zoom tetap bekerja (diuji dengan drag 50×44,5 px).
- `z-10` membuat struk berada di atas kartu diam; kartu `hover:z-30` tetap bisa naik saat diarahkan.
- Semua teks dekoratif (`***`, `**`, garis putus-putus, monogram) diberi `aria-hidden` atau tidak membawa informasi.

## File yang diubah

- `src/components/templates/infinite-canvas/components/CanvasCenterpiece.tsx` — komponen struk baru (mendukung `locale`, `interactive`, & klik membuka profil tanpa `hover:-translate-y` agar tidak bergetar).
- `src/components/templates/infinite-canvas/components/CanvasAboutModal.tsx` — pop-up kartu kertas editorial rasio tetap `4:5` (`aspect-[4/5]`, maks `56rem`/`95dvh` desktop) dengan tombol `✕` di luar kartu kertas, Polaroid berpenjepit paperclip, isi About Me per tab (**Tentang | Keahlian | Pengalaman | Filosofi**), indikator slider tab, layout 2 kolom soft skills, dan tanpa scrollbar tampak.
- `src/components/templates/infinite-canvas/InfiniteCanvasRenderer.tsx` — kirim skills, jumlah project, email, lokasi lewat helper bersama.
- `src/lib/infinite-canvas/layout.ts` — helper bersama `resolveCanvasCenterpieceData` & `resolveCardDesktopWidthPx`.
- `src/components/admin/canvas-editor/CanvasEditor.tsx` — ambil `about`/`hardSkills`/`contact` untuk centerpiece & teruskan ke stage/pratinjau.
- `src/components/admin/canvas-editor/EditorStage.tsx` — tampilkan `CanvasCenterpiece` (`interactive={false}`) dan latar/grid identik dengan renderer publik.
- `src/components/admin/canvas-editor/EditorCard.tsx` — ukuran kartu dinamis (`224/288/320 px`) + border sama dengan `CanvasProject`.
- `src/components/admin/canvas-editor/PreviewDialog.tsx` — teruskan `centerpiece` ke pratinjau.
- `src/components/templates/infinite-canvas/__tests__/InfiniteCanvasRenderer.test.tsx`, `canvasLayout.test.ts`, `CanvasEditor.test.tsx` — test struk, lebar kartu, dan centerpiece di builder.
- `CHANGELOG.md` — entri `[1.5.2]`.
- `src/lib/constants.ts` — `APP_VERSION = '1.5.2'`.
- `docs/tracker/INDEX_TRACKER.md` — entri 216.
- `docs/tracker/logs/fitur_centerpiece_struk_infinite_canvas_2026_12_14.md` — log ini.

## Verifikasi

- `npx tsc --noEmit` → 0 error (repo utama).
- `npm run lint` (`eslint src`) → 0 error/warning (repo utama).
- `npx vitest run` → **181 file / 1505 test PASS** (repo utama, mencakup `InfiniteCanvasRenderer.test.tsx` 15 PASS, `CanvasEditor.test.tsx` 5 PASS, `canvasLayout.test.ts` 4 PASS).
- Sinkronisasi D1 `default-site`: `infinite-canvas.layout.draft` & `infinite-canvas.layout.published` di-set ke formasi kanonis (`buildScaffoldCanvasDoc`), baca balik `draft === published` (`version: 4`).
- `npm run build` → dilewati karena port 3000 sedang dipakai proses `npm run dev` (`ensure-next-dev-not-running.js`).
- Browser `/preview/infinite-canvas` (tercatat dari sesi worktree sebelum transplant; pengecekan ulang browser di sesi Antigravity tidak tersedia karena MCP `chrome_devtools` belum terdaftar):
  - Desktop 1920×911, zoom 85%: struk 272×375 px, seluruh isi terlihat (tools, total, kontak, monogram).
  - Mobile 390×844: lebar struk 327 px, tidak terpotong, dock tetap di bawah.
  - Drag dari atas struk menggeser kamera (`translate(50px, 44.5px)`), RESET kembali ke 85%.
- Locale EN aktif saat pengujian: label `SELECTED WORKS`, `TOOLS`, `WORKS`, `OPEN A WORK`. Locale ID diuji di unit test (`10 KARYA`, `Tersedia untuk proyek baru`).

## Catatan / batasan

- Belum ada field foto portrait cutout di `AboutData`; struk memakai monogram inisial. Bila owner menyediakan foto, slot gambar bisa ditambahkan di antara wordmark dan line items.
- Struk memakai nama site apa adanya. Saat ini data site berjudul "Portfolio", jadi wordmark menampilkan "portfolio".
- Kartu yang berada tepat di belakang struk sebagian tertutup; ini disengaja agar struk terbaca utuh dan tetap bisa di-hover untuk naik.
