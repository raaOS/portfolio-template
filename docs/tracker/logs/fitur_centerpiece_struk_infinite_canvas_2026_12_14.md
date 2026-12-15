# Infinite Canvas — Centerpiece Gaya Struk Editorial (v1.5.2)

**Tanggal:** 2026-12-14
**Status:** ✅ Selesai & terverifikasi lokal + browser desktop/mobile. **Belum commit, belum deploy.**
**Worktree aktif:** `C:\Users\USER\.local\share\opencode\worktree\91c32c\sunny-knight` (OpenCode).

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

- `src/components/templates/infinite-canvas/components/CanvasCenterpiece.tsx` — komponen struk baru.
- `src/components/templates/infinite-canvas/InfiniteCanvasRenderer.tsx` — kirim skills, jumlah project, email, lokasi.
- `src/components/templates/infinite-canvas/__tests__/InfiniteCanvasRenderer.test.tsx` — scoping drawer + test isi struk.
- `CHANGELOG.md` — entri `[1.5.2]`.
- `src/lib/constants.ts` — `APP_VERSION = '1.5.2'`.
- `docs/tracker/INDEX_TRACKER.md` — entri 216.
- `docs/tracker/logs/fitur_centerpiece_struk_infinite_canvas_2026_12_14.md` — log ini.

## Verifikasi

- `npx tsc --noEmit` → 0 error.
- `npx eslint` pada 3 file terkait → 0 error.
- Targeted test `InfiniteCanvasRenderer.test.tsx` → **14 PASS**.
- Browser `/preview/infinite-canvas`:
  - Desktop 1920×911, zoom 85%: struk 272×375 px, seluruh isi terlihat (tools, total, kontak, monogram).
  - Mobile 390×844: lebar struk 327 px, tidak terpotong, dock tetap di bawah.
  - Drag dari atas struk menggeser kamera (`translate(50px, 44.5px)`), RESET kembali ke 85%.
- Locale EN aktif saat pengujian: label `SELECTED WORKS`, `TOOLS`, `WORKS`, `OPEN A WORK`. Locale ID diuji di unit test (`10 KARYA`, `Tersedia untuk proyek baru`).

## Catatan / batasan

- Belum ada field foto portrait cutout di `AboutData`; struk memakai monogram inisial. Bila owner menyediakan foto, slot gambar bisa ditambahkan di antara wordmark dan line items.
- Struk memakai nama site apa adanya. Saat ini data site berjudul "Portfolio", jadi wordmark menampilkan "portfolio".
- Kartu yang berada tepat di belakang struk sebagian tertutup; ini disengaja agar struk terbaca utuh dan tetap bisa di-hover untuk naik.

## Review lintas peran (2026-12-15)

**Kesimpulan:** alur pengunjung dan builder admin berjalan; deploy klien belum diuji dan ada satu integrasi preview yang tertinggal.

### Terverifikasi ulang

- Visitor `/preview/infinite-canvas` 1440×900: struk 272×377, 10 kartu, drag dari atas struk menggeser kamera (90×55), klik struk tidak membuka kartu di bawahnya, RESET kembali ke 85% / `translate(0,0)`, slide-over buka/tutup dan fokus kembali ke kartu, 0 console error.
- Admin `/admin/system/canvas`: 10/10 kartu, status `Published`/`Tersimpan`, tab Konten 7 panel, Pratinjau, Reset (dialog lalu batal), 0 console error. Panel AI memang sengaja tidak tersedia (dikunci test registry).
- Test: 7 file / **60 test PASS** (canvas doc, layout, renderer, service, route, registry, about schema); `CanvasEditor` **5 test PASS**; `tsc` 0; ESLint 0 pada file yang diubah.

### Temuan

1. **`/preview/[template]` belum mengirim dokumen published** ke `InfiniteCanvasRenderer` (`src/app/preview/[template]/page.tsx:106-107`), padahal homepage sudah (`src/app/page.tsx:131-138`) dan endpoint publish me-revalidate `/preview/infinite-canvas`. Setelah publish, halaman preview tetap memakai fallback. Perbaikan kecil: impor `getPublishedCanvasSafe(SITE_ID)`, lalu `<InfiniteCanvasRenderer data={templateData} doc={doc} />` — perlu izin owner karena mengubah route lama.
2. **`next-env.d.ts` masih menunjuk `.next/dev/types`** (artefak dev). Kembalikan ke `.next/types` sebelum commit.
3. **Pemeriksaan versi read-then-write** (`infiniteCanvasLayoutService.ts:68-79`, `91-111`) belum atomik; dua tab bisa lolos bersamaan. Dampak rendah untuk single admin. Publish saat autosave baru berjalan bisa 409.
4. **`PreviewDialog`/`ProjectPickerModal` belum punya** `role="dialog"`, `aria-modal`, dan focus trap (drawer sudah via `useModalA11y`). Minor, admin-only.
5. **Struk menampilkan `TOTAL 21 WORKS` / `NO. 021`** (semua project) sementara kanvas hanya memuat 10 kartu terpilih. Perlu konfirmasi owner apakah ini disengaja; kalau bukan, ganti ke jumlah kartu (`10`) atau beri label "21 works total".

### Belum bisa diuji

- Penyembunyian 7 app lama untuk template `infinite-canvas` di site klien butuh mengubah `active_template_key` produksi D1. Kode + test registry sudah membuktikan filter; visual belum.
- Deploy klien / `deployClient()` belum dijalankan. Gate publish: 1–10 project published; klien baru harus publish project dulu lewat tab Konten.

**Status:** belum commit, belum deploy.
