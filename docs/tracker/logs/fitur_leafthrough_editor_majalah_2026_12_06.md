# LeafThrough Magazine Editor — Tracker Fase & Handoff (target v1.4.0, 2026-12-06)

> **Dokumen ini adalah sumber kebenaran rencana dan status kerja.**
> Bukan kode. Jangan menganggap commit lama sebagai status terbaru.
> Setiap agent yang melanjutkan **wajib membaca Bab 0**, lalu memperbarui dokumen ini setelah selesai satu fase.

**Status keseluruhan:** 🟢 **FASE 0-5.8 SELESAI; RILIS 1.4.0 LIVE; PATCH 1.4.1 LOKAL (BELUM DEPLOY)** — LeafThrough sudah dijual (`orderable: true`, `minBuild=1.4.0`), produksi `makeitbetter.my.id` melaporkan `1.4.0`. Patch `1.4.1` menambahkan `ownerVisible` agar app Majalah tetap terlihat di panel admin owner saat template aktif masih `os-desktop`, plus poles UI editor gaya Apple & penghapusan background hover ikon; belum di-deploy. Sisa satu item owner: **4.9** demo layout + screenshot.
**Repo kerja:** `C:\Users\USER\Documents\tamplate-portofolio`
**Branch:** `main` · **HEAD Fase 5:** `d027b41` · **HEAD Fase 4:** `691442d` + `4031da6` (import dinamis renderer) · **arsip:** `archive/leafthrough-d1` (`e85dfb9`)
**Rilis target:** `1.4.0` (versi kode sudah 1.4.0; belum di-deploy)
**Pemilik keputusan:** owner. Agent tidak boleh mengubah keputusan terkunci tanpa izin eksplisit.

---

## 0. CARA MELANJUTKAN (BACA DULU — WAJIB)

### 0.1 Urutan wajib setiap sesi baru

1. Baca dokumen ini sampai **Bab 10 (Handoff Terakhir)**.
2. Jalankan pemeriksaan kondisi:
   ```powershell
   cd C:\Users\USER\Documents\tamplate-portofolio
   git status --short
   git log --oneline -8
   git branch --list "archive/*"
   ```
3. Buka **Papan Status** (Bab 1). Cari fase pertama yang statusnya `[ ]` / 🟡.
4. Kerjakan **hanya fase itu**. Jangan melompat ke fase berikutnya sebelum acceptance criteria fase sekarang lulus.
5. Setelah selesai (atau saat token hampir habis):
   - perbarui checklist fase,
   - perbarui Papan Status,
   - tambahkan baris di **Log Eksekusi**,
   - tulis **Handoff Terakhir** dengan format Bab 10,
   - update `docs/tracker/INDEX_TRACKER.md`.
6. Satu fase = satu commit terpisah. Jangan campur revert, fondasi, dan editor dalam satu commit.

### 0.2 Aturan keselamatan kerja

- **Jangan** `git reset --hard` sebelum membuat branch arsip.
- **Jangan** `git clean -fd` selama dokumen tracker ini masih untracked — bisa terhapus.
- **Jangan** deploy ke produksi tanpa perintah eksplisit owner.
- **Jangan** mengaktifkan penjualan template (`orderable: true`) sebelum Fase 4 lulus.
- **Jangan** memakai kartu/PayPal owner untuk aktivasi R2 akun klien.
- **Jangan** menghapus resource klien (Worker/D1/R2/zona).
- Folder worktree OpenCode (`...\.local\share\opencode\worktree\...`) **bukan** repo kerja. Selalu bekerja di path repo di atas.

### 0.3 Jika token habis di tengah jalan

Tulis di **Handoff Terakhir** (Bab 10), minimal:

- fase dan nomor task terakhir,
- file yang sudah diubah dan yang belum disimpan,
- perintah terakhir yang dijalankan + hasil/error persis,
- status `git status --short` dan commit terakhir,
- 3 langkah berikutnya yang paling konkret,
- hal yang **tidak** boleh diulang.

Agent berikutnya **dilarang mulai dari nol**. Baca handoff, cek git, lanjutkan dari task pertama yang belum dicentang.

---

## 1. PAPAN STATUS

| Fase | Nama | Status | Commit | Terakhir diperbarui |
|---|---|---|---|---|
| 0 | Arsip & revert total ke artwork statis | 🟢 Selesai | `a95ca36` + `925eef6` | 2026-12-06 |
| 1 | Fondasi dokumen + renderer halaman | 🟢 Selesai | `93127f5` | 2026-12-07 |
| 2 | Editor majalah freeform (MVP) | 🟢 Selesai | `0b29961` | 2026-12-07 |
| 3 | Publik 3D, hotspot, aksesibilitas, mobile | 🟢 Selesai | `fase-3` (lihat git log) | 2026-12-07 |
| 4 | Upgrade LeafThrough menjadi template yang dijual | 🟢 Selesai (kode) | `691442d` | 2026-12-07 |
| 5 | Hardening, test penuh, dokumentasi, rilis | 🟢 5.1–5.7 selesai & live; 5.8 dilewati owner | `d027b41` + deploy Worker `15b98633` | 2026-12-08 |

**Fase berjalan:** — (semua fase agent selesai; 5.8 dilewati owner; 4.9 milik owner)
**Fase terakhir selesai:** Patch 1.4.1 (ownerVisible app Majalah + poles UI editor) — 2026-12-08
**Next action:** owner memakai app Majalah di panel admin lokal untuk menyusun demo 4.9; deploy patch 1.4.1 hanya jika owner memerintahkan.

---

## 2. RINGKASAN KEPUTUSAN OWNER (TERKUNCI)

| Topik | Keputusan | Konsekuensi |
|---|---|---|
| Pekerjaan v1.3.105–106 | **Revert total** ke artwork statis `9599a88^` | Katalog masonry/D1/drawer hilang dari `main`; disimpan di branch arsip |
| Editor | **Freeform absolut + smart guides** | Mirip Canva/Framer, bukan grid Gutenberg |
| Format halaman | **Portrait 744×1024**, satu rasio global | Sama dengan rasio artwork lama 1069×1472 |
| Batas halaman | **Maks 24**, publish wajib genap | Cover kanan & back cover kiri tampil sendiri |
| Tambah halaman | **Utama per spread (2)**, tetap ada sisip 1 | Draft boleh ganjil; publish ditolak sampai genap |
| Isi awal | **Kosong**, tanpa auto-fill dari D1 | Scaffold minimal 4 halaman; tidak ada katalog otomatis |
| Blok MVP | Statis + **project card** + **kontak** | Teks, heading, gambar, project, kutipan, kontak, garis/shape |
| Status produk | **Upgrade menjadi template yang dijual** | Registry, entitlement, gate versi, homepage, marketing |
| Harga | **Rp199.000** mengikuti aturan yang sudah terkunci | Perubahan harga = keputusan owner terpisah |
| Versi rilis | **1.4.0** | Perubahan arsitektur template, bukan patch |
| Deploy 2026-12-08 | **Tunda deploy** sampai demo 4.9 (layout + screenshot) selesai | Kode `1.4.0` tetap di `main` lokal, belum terpasang di produksi; deploy menunggu perintah owner berikutnya |
| Deploy 2026-12-08 (lanjutan) | Owner memerintahkan **deploy sekarang**; deploy produksi `1.4.0` dieksekusi | Produksi live v1.4.0; demo 4.9 tetap menyusul |
| Site uji 5.8 | **Dilewati** (keputusan owner 2026-12-08) | Gladi tetap v1.3.90 + `os-desktop`; tidak ada order uji yang mengotori laporan pendapatan |

### Default yang dipakai jika owner tidak menentukan lain

1. Editor berupa app **Majalah** di zona **Tampilan** desktop admin, dengan tombol layar penuh.
2. Scaffold 4 halaman: cover berisi judul situs (terikat data), 2 halaman dalam kosong, back cover berisi kontak (terikat data).
3. Draft ganjil boleh; publish wajib genap. Tombol **Rapikan** menambah/menghapus halaman kosong.
4. Undo/redo minimal 50 langkah; autosave 1,5 detik.
5. `WorkDrawer` dan pengukuran hotspot diambil dari branch arsip, bukan ditulis ulang.
6. `/preview/leafthrough` memakai layout published milik site owner; jika belum ada, fallback artwork statis.
7. Site klien tanpa layout menampilkan cover “Majalah belum disusun”, bukan konten demo orang lain.
8. Navigasi header memakai `section` per halaman; item tanpa halaman disembunyikan.

---

## 3. KONDISI BASELINE (SEBELUM FASE 0)

### 3.1 Git

- `main` ahead 3 dari `origin/main`.
- Commit yang akan diarsipkan:
  - `9599a88` — halaman flipbook dari data D1 (v1.3.105)
  - `0b2010a` — katalog masonry + drawer (v1.3.106)
  - `e85dfb9` — still hero masonry + dokumen v1.3.106
- Perubahan **belum di-commit** saat dokumen dibuat:
  - `next-env.d.ts` (efek `next dev`, bukan fitur)
  - `src/components/templates/leafthrough/pages.tsx`
  - `src/components/templates/leafthrough/leafthrough.css`
  - `src/components/templates/leafthrough/__tests__/pages.test.tsx`
  - `src/components/templates/leafthrough/__tests__/LeafThroughDemo.test.tsx`
  - Empat file terakhir = percobaan portrait 2 kolom; **sengaja dibuang** di Fase 0.
- Branch arsip yang akan dibuat: `archive/leafthrough-d1`.
- Log 205 & 206 sudah disalin ke `docs/tracker/logs/arsip/` (2026-12-06) agar tidak hilang saat reset.

### 3.2 Kondisi demo saat ini

- `/preview/leafthrough` memakai halaman D1 + masonry (v1.3.106).
- Template **belum dijual**: `orderable: false`, tidak ada di `src/lib/templates/registry.ts`.
- Artwork statis lama ada di `public/leafthrough/pages/` pada commit `9599a88^`.
- Hero still lama: `public/landing/leafthrough.webp`.
- `browse` MCP tercatat offline (`paired-offline`); fallback gunakan `agent-browser`.

### 3.3 Yang dipelajari dari v1.3.105–106 (jangan diulang)

- Rasterisasi semua halaman di browser mahal; 24 halaman butuh strategi memori (blob, bukan canvas array).
- Mengukur hotspot dari `[data-leafthrough-hit-area]` benar; jangan hitung ulang kamera 3D.
- Tombol overlay di atas halaman bisa membunuh drag; klik harus dideteksi tanpa menangkap `pointerdown`.
- Teks di dalam flipbook selalu raster: tidak bisa diselect/SEO. Wajib mode baca teks.
- Pagination otomatis dari data menghasilkan jumlah halaman yang sulit diprediksi; editor bebas harus menyimpan dokumen eksplisit.

---

## 4. TARGET AKHIR (DEFINITION OF DONE)

LeafThrough dinyatakan selesai jika semua ini benar:

1. Klien bisa membuka **Admin → Tampilan → Majalah** dan menyusun halaman secara bebas: drag, resize, snap, layer, teks, gambar, project card, kontak.
2. Klien bisa menambah/menghapus/mengurutkan halaman (maks 24; publish wajib genap).
3. Draft tersimpan otomatis; publish terpisah; ada reset ke published dan reset ke scaffold.
4. Pratinjau 3D menampilkan draft; situs publik menampilkan published.
5. Halaman publik bisa dibalik dengan semua efek LeafThrough; hotspot project/kontak bisa diklik tanpa mematikan drag.
6. Mobile memakai layout single + “Daftar halaman” + “Baca teks”.
7. Semua teks halaman punya transkrip aksesibilitas; tidak ada HTML mentah.
8. `LeafThrough` ada di registry, bisa dibeli/diaktifkan lewat portal, dengan gate build minimum.
9. `npm test`, `tsc --noEmit`, `eslint`, dan verifikasi browser lulus.
10. Dokumentasi (tracker, CHANGELOG, AGENTS, operations) diperbarui.

---

## 5. ARSITEKTUR KANONIK

### 5.1 Dua lapis

- **Konten** — CRUD lama: `projects`, `about`, `experiences`, `hardSkills`, `testimonials`, `contact`.
- **Tata letak** — dokumen baru `MagazineDoc`: halaman + blok absolut.

Project card dan blok kontak **membaca** data konten; tidak menduplikasi isi. Jika project diubah di CRUD, majalah ikut berubah setelah rasterisasi ulang.

### 5.2 Skema dokumen

```ts
// src/types/magazine.ts
export type MagazinePageRole = 'cover' | 'inner' | 'back';
export type MagazineSection = 'about' | 'work' | 'experience' | 'contact';

export interface MagazineDoc {
  version: 1;
  format: 'portrait-744x1024';
  theme: { ink: string; paper: string; accent: string };
  pages: MagazinePage[];
}

export interface MagazinePage {
  id: string;                 // unik, stabil
  role: MagazinePageRole;
  section?: MagazineSection;
  background?: { kind: 'paper' | 'solid' | 'image'; value?: string };
  blocks: MagazineBlock[];
}

export interface MagazineBlock {
  id: string;
  type: 'text' | 'heading' | 'image' | 'project' | 'quote'
      | 'contact' | 'divider' | 'shape';
  x: number; y: number; w: number; h: number;   // koordinat halaman 744×1024
  z: number;
  style: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    lineHeight?: number;
    letterSpacing?: number;
    align?: 'left' | 'center' | 'right';
    color?: string;
    background?: string;
    radius?: number;
    fit?: 'contain' | 'cover';
  };
  content: {
    text?: string;
    mediaId?: string;
    mediaUrl?: string;
    projectId?: string;
  };
  action?: { kind: 'project' | 'url' | 'email'; value?: string };
}
```

Aturan:

- Semua koordinat dalam satuan halaman; zoom hanya mengubah tampilan.
- `x/y` di-clamp ke halaman; tidak ada bleed di v1.
- `z` menentukan urutan; layer list menampilkan urutan yang sama.
- Teks = plain text + line break. Tidak ada HTML/rich text di v1.
- `project` wajib punya `projectId`; jika project hilang, tampilkan placeholder di editor dan lewati di publik.
- `contact` membaca `about.professional.contacts` + `contact.info`.
- Gambar default `fit: 'contain'` (tidak dipotong). `cover` hanya pilihan eksplisit.

### 5.3 Penyimpanan

Gunakan `site_settings` (sudah ada, `UNIQUE(site_id, setting_key)`), **tanpa tabel baru**:

| Key | Isi |
|---|---|
| `leafthrough.layout.draft` | JSON `MagazineDoc` draft |
| `leafthrough.layout.published` | JSON `MagazineDoc` published |
| `leafthrough.layout.version` | nomor versi draft/published untuk optimistic concurrency |

Nilai disimpan sebagai string JSON. Jangan campur dengan `db.ref('content/...')` atau `getD1Value` pada key yang sama.

### 5.4 API admin

| Method | Route | Fungsi |
|---|---|---|
| GET | `/api/admin/leafthrough` | Baca draft + published + versi; buat scaffold bila belum ada |
| PUT | `/api/admin/leafthrough` | Simpan draft (validasi Zod + `baseVersion`) |
| POST | `/api/admin/leafthrough/publish` | Validasi draft, salin ke published, naikkan versi |
| POST | `/api/admin/leafthrough/reset` | Body `{ target: 'published' \| 'scaffold' }` |

Semua route: auth admin (`validateSiteMutationRequest`), CSRF, audit log, `SITE_ID` dari server. Tidak memakai `requireOwnerMode()` karena ini fitur klien.

Batas server:

- halaman 2–24; publish wajib genap;
- maks 40 blok per halaman;
- teks maks 2.000 karakter;
- JSON maks 256 KB;
- URL aksi hanya `http:`, `https:`, `mailto:`;
- media harus milik site (`media_assets` atau path R2 site);
- tolak key/field tak dikenal (Zod strict).

### 5.5 Aturan halaman & spread

Engine LeafThrough memasangkan halaman `[2p-1, 2p]` pada layout spread:

- posisi 0 → halaman 1 (cover) **sendirian di kanan**;
- posisi 1 → halaman 2 (kiri) + 3 (kanan);
- posisi 2 → halaman 4 + 5;
- halaman terakhir (genap) → back cover **sendirian di kiri**.

Karena itu:

- Jumlah genap = cover & back cover punya tempat benar.
- **Tambah spread** menambah 2 halaman setelah spread aktif.
- **Sisip 1 halaman** menambah 1 halaman; editor menampilkan badge L/R dan memperingatkan paritas.
- **Hapus 1 halaman** boleh; publish diblokir jika jumlah ganjil.
- Tombol **Rapikan** menambah/menghapus halaman kosong agar genap.
- Posisi cover & back cover dikunci; isinya bebas.
- `section` menentukan target navigasi header; halaman pertama dengan section itu dipakai.

### 5.6 Pipeline render

1. Server membaca `MagazineDoc` published + data konten.
2. `MagazineDocument` merender halaman menjadi `.lt-sheet` tersembunyi (744×1024).
3. `useSheetCanvases` merasterisasi tiap halaman → blob URL (bukan canvas array).
4. Engine LeafThrough memuat blob URL sebagai halaman.
5. Hotspot dihitung dari `[data-leafthrough-hit-area]` + koordinat blok.
6. Klik pada blok menjalankan aksi; drag tetap diteruskan ke engine.

Editor memakai `MagazineSheet` yang sama secara datar; tidak mengedit di dalam 3D. Pratinjau 3D = modal yang merasterisasi draft saat dibuka.

### 5.7 Rasterisasi & memori

- `toCanvas(sheet, { width: 744, height: 1024, pixelRatio: 1, skipFonts: true })`.
- Setelah rasterisasi: `canvas.toBlob('image/webp', 0.92)` → `URL.createObjectURL` → kosongkan canvas.
- Simpan blob URL sampai komponen unmount; engine mengelola tekstur dan membuang halaman jauh.
- 24 halaman adalah batas keras v1. Jangan menaikkan tanpa mengukur waktu load & memori di mobile.
- Font v1 = font sistem. Font kustom ditunda karena memperlambat snapshot dan menambah dependensi.

### 5.8 Hotspot & aksi

- Jangan menaruh `<button>` overlay penuh di atas blok.
- Hotspot tidak menangkap `pointerdown`; engine tetap menerima drag.
- Klik dideteksi di wrapper: hit-test koordinat blok; jika pointer bergerak > 6 px, anggap drag.
- Aksi:
  - `project` → buka `WorkDrawer` (cherry-pick dari branch arsip),
  - `url` → tab baru `rel="noopener noreferrer"`,
  - `email` → `mailto:`.
- Hover hanya highlight/teaser, tidak menghalangi pointer.
- Mobile (layout single) memakai daftar halaman/karya, bukan hotspot spread.

### 5.9 Template upgrade

Saat LeafThrough dijual:

- `src/lib/templates/registry.ts`: tambah `leafthrough`, tambah `minBuild` di `TemplateMeta`.
- `src/app/page.tsx`: cabang `activeTemplateKey === 'leafthrough'` → renderer majalah, tanpa chrome OS/dock.
- `src/app/preview/[template]/page.tsx`: tambah `leafthrough` ke `PREVIEW_SLUGS`, metadata, switch renderer.
- `src/components/landing/templates.ts`: `orderable: true`, copy fitur baru.
- `src/app/admin/desktop/types.ts`: `TemplateScope` tambah `'leafthrough'`.
- `src/app/admin/desktop/templateScope.ts`: label “Majalah”.
- `src/app/admin/desktop/registry.ts`: app **Majalah** di zona Tampilan, `templateScope: ['leafthrough']`.
- `src/app/admin/desktop/WindowContentRenderer.tsx`: mapping panel editor.
- `scripts/onboarding/template-purchase.ts`: gate `minBuild` per template.
- Seed katalog: `src/crud/shared/db/seed.ts` otomatis membaca `TEMPLATES`; verifikasi D1 owner.
- Harga tetap Rp199.000; entitlement tetap ditulis portal, bukan Worker klien.

### 5.10 Keamanan

- Tidak ada `innerHTML`, `dangerouslySetInnerHTML`, `eval`.
- Teks disimpan plain; React meng-escape.
- URL aksi di-whitelist; tolak `javascript:`, `data:`, path aneh.
- Media hanya milik site; jangan fetch URL sembarang di server.
- SVG upload: hindari atau sanitasi (SVG bisa mengeksekusi script jika dibuka langsung).
- CSRF + auth + audit untuk semua mutasi.
- Draft/published terpisah; publish tidak pernah menimpa draft.
- Optimistic concurrency via `baseVersion`; dua tab tidak saling menimpa diam-diam.
- Reset ke published/scaffold wajib tersedia.

### 5.11 Aksesibilitas & mobile

- Setiap halaman menghasilkan transkrip dari blok (urut `y`, lalu `x`).
- Transkrip dikirim ke engine sebagai `text`/`alt`.
- Mode **Baca teks**: HTML asli, bisa diselect, gambar dengan alt; berguna untuk mobile & SEO.
- Header mobile: tombol “Daftar halaman” dan “Baca teks”.
- Engine `layout="auto"` sudah memilih single di layar sempit.

---

## 6. FASE 0 — ARSIP & REVERT TOTAL

**Tujuan:** kembali ke baseline artwork statis v1.3.104, tanpa kehilangan riwayat eksperimen D1.

**Prasyarat:** owner sudah menyetujui revert total.

### Task

- [x] 0.1 Verifikasi git:
  ```powershell
  cd C:\Users\USER\Documents\tamplate-portofolio
  git status --short
  git log --oneline -5
  ```
  Hasil: HEAD `e85dfb9`, ahead 3 dari `origin/main`, ada 5 file portrait belum di-commit (disengaja dibuang).
- [x] 0.2 Pastikan log arsip sudah ada:
  ```powershell
  Get-ChildItem docs\tracker\logs\arsip
  ```
  Hasil: `fitur_leafthrough_template_data_d1_2026_12_05.md` (5.725 B) + `fitur_leafthrough_katalog_masonry_2026_12_06.md` (5.946 B).
- [x] 0.3 Buat branch arsip:
  ```powershell
  git branch archive/leafthrough-d1 HEAD
  git branch --list "archive/*"
  ```
  Hasil: `archive/leafthrough-d1` → `e85dfb9 chore(leafthrough): still hero masonry + dokumen v1.3.106`.
- [x] 0.4 Reset ke sebelum v1.3.105:
  ```powershell
  git reset --hard 9599a88^
  ```
  Hasil: `HEAD is now at a95ca36 feat(hero): LeafThrough masuk tumpukan hero + slot Video Hero (v1.3.104)`. Perubahan portrait yang belum di-commit hilang — **ini disengaja**.
- [x] 0.5 Verifikasi baseline:
  - `src/lib/constants.ts` → `export const APP_VERSION = '1.3.104';` ✅
  - `public/leafthrough/pages/*.png` → **12 file** ✅
  - `src/components/templates/leafthrough/artwork.ts` → ada ✅
  - `pages.tsx`, `useSheetCanvases.ts`, `WorkDrawer.tsx` → tidak ada ✅ (`WorkListDialog.tsx` ikut hilang)
- [x] 0.6 Tambahkan entri INDEX 205/206/207 (Bab 18). Entri 205/206 menunjuk ke `arsip/`, 207 menunjuk dokumen ini.
- [x] 0.7 Commit dokumentasi → `925eef6 chore(leafthrough): arsipkan eksperimen D1 + tracker fase editor majalah` (4 file, 997 insertions; pre-commit lint PASS).
  `next-env.d.ts` tidak ikut di-commit.

### Acceptance

- [x] `/preview/leafthrough` HTTP **200** di dev server (port 3000). ⚠️ Pemeriksaan visual 12 halaman + 0 console error **belum** dicatat dengan screenshot; agent berikutnya sebaiknya verifikasi ulang saat Fase 1/3 menyentuh renderer.
- [x] `npx vitest run src/components/templates/leafthrough` → **1 file, 3 test PASS** (2,30 dtk).
- [x] Branch `archive/leafthrough-d1` berisi v1.3.106 lengkap.
- [x] `git status` bersih dari file kode; hanya menyisakan dokumen tracker baru (`docs/tracker/logs/arsip/`, dokumen ini) sebelum commit.
- [x] Papan Status Fase 0 → 🟢, Handoff Terakhir diperbarui.

### Jangan

- Jangan menghapus branch arsip.
- Jangan menyalin kembali masonry ke `main` tanpa keputusan owner baru.
- Jangan deploy.

---

## 7. FASE 1 — FONDASI DOKUMEN + RENDERER

**Tujuan:** dokumen layout bisa dibuat, divalidasi, disimpan, dan dirender menjadi halaman — belum ada editor penuh.

### Task

- [x] 1.1 `src/types/magazine.ts` — tipe `MagazineDoc`, `MagazinePage`, `MagazineBlock`, konstanta `PAGE_WIDTH=744`, `PAGE_HEIGHT=1024`.
- [x] 1.2 `src/lib/magazine/schema.ts` — Zod strict + validasi batas + normalisasi (id unik, clamp koordinat, tolak field asing, validasi `pageBackgroundSchema`, cegah `//` & CSS breakout).
- [x] 1.3 `src/lib/magazine/scaffold.ts` — `createScaffoldDoc({ siteName, contact })`: 4 halaman (cover, 2 inner kosong, back kontak).
- [x] 1.4 `src/lib/services/magazineLayoutService.ts` — baca/tulis `site_settings` draft/published/version; buat scaffold saat GET pertama; guard media kepemilikan site.
- [x] 1.5 API:
  - `src/app/api/admin/leafthrough/route.ts` (GET/PUT),
  - `src/app/api/admin/leafthrough/publish/route.ts`,
  - `src/app/api/admin/leafthrough/reset/route.ts`,
  - test route dengan mock auth/CSRF (`src/app/api/admin/leafthrough/__tests__/route.test.ts`).
- [x] 1.6 Komponen render:
  - `src/components/templates/leafthrough/MagazineSheet.tsx` — satu halaman dari `MagazinePage`;
  - `src/components/templates/leafthrough/MagazineBlock.tsx` — semua tipe blok (mode `editor` & `public`);
  - `src/components/templates/leafthrough/MagazineDocument.tsx` — daftar `.lt-sheet` tersembunyi/terlihat;
  - data binding project/kontak dilakukan di server/loader, bukan fetch di dalam sheet.
- [x] 1.7 Halaman uji sementara di admin (`src/app/admin/debug/leafthrough/page.tsx`): tampilkan scaffold, simpan draft, publish, reset, dan uji rasterisasi halaman 1.
- [x] 1.8 Test:
  - `src/lib/magazine/__tests__/schema.test.ts` — valid/invalid, batas, URL, duplikat id;
  - `src/lib/magazine/__tests__/scaffold.test.ts` — 4 halaman, role, kontak;
  - `src/lib/services/__tests__/magazineLayoutService.test.ts` — draft/published/version;
  - `src/components/templates/leafthrough/__tests__/MagazineSheet.test.tsx` — semua tipe blok + binding.

### Acceptance

- [x] GET membuat scaffold 4 halaman jika kosong; GET kedua tidak menimpa.
- [x] PUT menyimpan draft; reload mengembalikan dokumen yang sama.
- [x] Publish menolak halaman ganjil, >24, blok >40, teks >2.000, URL `javascript:`.
- [x] `npx tsc --noEmit` 0 error; eslint bersih; test baru PASS (6 file, 28 test).
- [x] `.lt-sheet` yang dirender berukuran 744×1024 dan bisa dirasterisasi (terverifikasi Chromium + `html-to-image` `toCanvas` → `744×1024`, WebP blob `7.324` B).
- [x] Update tracker + INDEX + handoff.

### Catatan

- Jangan menambah tabel D1. `site_settings` cukup.
- Jangan menyimpan HTML.
- Jangan membuat editor penuh di fase ini.

---

## 8. FASE 2 — EDITOR MAJALAH FREEFORM (MVP)

**Tujuan:** klien bisa menyusun halaman sendiri dan menyimpan draft.

### Task

- [x] 2.1 Daftarkan app admin **Majalah** di zona **Tampilan**:
  - `src/app/admin/desktop/registry.ts` (`templateScope: ['leafthrough']`, default window besar `1280×800`),
  - `src/app/admin/desktop/WindowContentRenderer.tsx`,
  - `src/app/admin/desktop/types.ts` + `templateScope.ts` + `src/app/api/admin/site-template/route.ts` (`'leafthrough'` → label `"Majalah"`),
  - panel `src/app/admin/desktop/panels/MagazineEditorPanel.tsx` + rute langsung `src/app/admin/system/magazine/page.tsx`.
- [x] 2.2 Struktur editor di `src/components/admin/magazine-editor/` & helper murni di `src/lib/magazine/`:
  - `MagazineEditor.tsx` — layout 3 panel + toolbar + fullscreen,
  - `PageStrip.tsx` — thumbnail spread, tambah spread/sisip 1/duplikat/hapus/urut,
  - `EditorCanvas.tsx` — kanvas 744×1024, zoom, margin 68 px, guides, overlay interaktif + HUD koordinat,
  - `BlockPalette.tsx` — teks, heading, gambar, project, kutipan, kontak, garis/shape,
  - `Inspector.tsx` — posisi/ukuran/tipografi/warna/layer/aksi/binding,
  - `MediaPickerModal.tsx` — pemilih aset situs (projects/wallpaper/explorer) + upload langsung ke R2,
  - `LayerList.tsx`, `PreviewDialog.tsx` (placeholder Fase 2 dengan cek kesiapan publish),
  - `snapGuides.ts`, `src/lib/magazine/editorOps.ts`, `src/lib/magazine/bindings.ts`,
  - `hooks/useEditorHistory.ts`, `hooks/useAutosave.ts`, `hooks/useBlockDrag.ts`.
- [x] 2.3 Drag & resize:
  - pointer capture, rAF, jangan update server per piksel,
  - snap ke margin (68 px), tengah, tepi blok lain; threshold ±6 px,
  - resize 8 handle; `Shift` menjaga rasio gambar; min 24×24,
  - panah nudge 1 px, `Shift` 10 px.
- [x] 2.4 Teks:
  - double-click → textarea overlay dengan font sama,
  - commit blur, Esc batal; plain text + line break.
- [x] 2.5 Gambar:
  - picker media existing + upload R2 (`useStorageUpload`), default `contain`,
  - `cover` hanya pilihan eksplisit; peringatan crop tampil saat `cover` dipilih.
- [x] 2.6 Project & kontak:
  - project picker (cari judul), render cover + judul + client + tahun,
  - kontak terikat data (`about.professional.contacts` + `contact.info`); placeholder jika kosong.
- [x] 2.7 Halaman:
  - tambah spread, sisip 1 (badge L/R), duplikat, hapus, urutkan,
  - cover/back terkunci posisi,
  - indikator “ganjil — publish perlu genap”, tombol Rapikan.
- [x] 2.8 State:
  - undo/redo minimal 50 snapshot dokumen; satu entri per operasi drag,
  - autosave 1,5 detik; indikator Tersimpan/Gagal; beforeunload guard,
  - optimistic `baseVersion` (termasuk `flushSave` mengembalikan `version` terbaru sebelum publish); konflik 409 → tawarkan muat ulang.
- [x] 2.9 Navigasi section:
  - inspector memilih `section` halaman,
  - header memakai halaman pertama dengan section tersebut.
- [x] 2.10 Test komponen & unit (`editorOps.test.ts`, `snapGuides.test.ts`, `useEditorHistory.test.ts`, `MagazineEditor.test.tsx`, `templateScope.test.ts`).

### Acceptance

- [x] Buka editor → scaffold 4 halaman; tambah teks, heading, gambar, project, kontak; pindah, resize, layer.
- [x] Simpan → reload → dokumen identik (round-trip API + `flushSave` teruji).
- [x] Undo/redo bekerja setelah drag (`commitTransaction`) dan setelah edit/hapus.
- [x] Tambah spread, sisip 1, hapus 1; indikator ganjil muncul; publish ditolak sampai genap.
- [x] Tidak ada HTML mentah; teks aneh ( `<script>` ) tampil sebagai teks.
- [x] `tsc`, eslint, test editor PASS (13 file, 66 test PASS).
- [x] Update tracker + INDEX + handoff.

---

## 9. FASE 3 — PUBLIK 3D, HOTSPOT, A11Y, MOBILE

**Tujuan:** layout published tampil sebagai majalah 3D nyata dan bisa diinteraksikan.

### Task

- [x] 3.1 Ambil `WorkDrawer.tsx` + CSS + test dari branch arsip (`src/components/templates/leafthrough/WorkDrawer.tsx`, `WorkDrawer.test.tsx`, `leafthrough.css`).
- [x] 3.2 Buat/adaptasi `useSheetCanvases.ts` dengan WebP blob URL (`image/webp`, 0.92) + pembersihan canvas (`width=0, height=0`) + revoke URL saat unmount.
- [x] 3.3 `LeafThroughSite.tsx` (client) + `LeafThroughRenderer.tsx` + sambung `/preview/leafthrough` (`getPublishedMagazine()` dengan fallback `LeafThroughDemo`):
  - header brand + nav section (item kosong disembunyikan) + kredit “LeafThrough (MIT)”,
  - engine `layout="auto"`, `pageAspect = 1024/744`,
  - progress loader, navigasi prev/next, nomor halaman,
  - tombol “Baca teks” dan “Daftar halaman” untuk mobile.
- [x] 3.4 Hotspot non-blocking (`pointer-events: none` visual highlight; hit-test di wrapper dari `[data-leafthrough-hit-area]` dengan ambang klik `≤ 6 px` agar drag tetap diteruskan ke engine; aksi project → `WorkDrawer`, url → tab baru `noopener,noreferrer`, email → `mailto:`).
- [x] 3.5 Pratinjau 3D nyata di editor (`PreviewDialog.tsx`): rasterisasi draft saat modal dibuka, progress + navigasi + tutup Esc/backdrop.
- [x] 3.6 Aksesibilitas (`src/lib/magazine/transcript.ts`): transkrip per halaman urut `y` lalu `x`, `alt` gambar, mode baca teks HTML asli selectable.
- [x] 3.7 Mobile: engine `layout="auto"` (single di layar sempit), header wrap rapi, Daftar halaman & Baca teks & WorkDrawer, 0 overflow horizontal.
- [x] 3.8 Test + uji beban Chromium:
  - `transcript.test.ts` (3), `LeafThroughSite.test.tsx` (4), `WorkDrawer.test.tsx` (1), total suite LeafThrough/Editor 11 file / 41 test PASS,
  - Uji beban 24 halaman Chromium (`744×1024` → WebP blob): `1.618 ms`, total `160.014 B`, heap `9,5 MB`, 0 overflow pada `1440×900`, `1280×800`, `390×844`.

### Acceptance

- [x] Publish → `/preview/leafthrough` menampilkan layout published (`LeafThroughSite`), atau fallback `LeafThroughDemo` jika belum ada published.
- [x] 10–24 halaman; progres load selesai; tidak ada halaman kosong (24 hal teruji `1.618 ms` / `9,5 MB`).
- [x] Hotspot tepat menutupi blok pada spread (`projectHotspotsToSpread`); recalculate pada `resize`.
- [x] Drag dari area blok tetap bekerja (hotspot pasif `pointer-events: none`, klik hanya `≤ 6 px`).
- [x] Drawer project, URL, email bekerja; Esc/backdrop menutup.
- [x] Mode teks bisa diselect; transkrip urut `y` lalu `x` sesuai isi.
- [x] Mobile single + daftar + drawer; 0 overflow.
- [x] `tsc`, eslint, test PASS.

---

## 10. FASE 4 — JADIKAN TEMPLATE YANG DIJUAL

**Tujuan:** LeafThrough masuk registry, bisa dibeli/diaktifkan, dirender sebagai homepage klien, dengan gate build.

**Prasyarat:** Fase 3 lulus; owner menyetujui penjualan.

### Task

- [x] 4.1 Registry:
  - `TemplateMeta` tambah `minBuild?: string`;
  - `TEMPLATES` tambah `leafthrough` (name “LeafThrough”, deskripsi majalah 3D + editor);
  - `minBuild` = versi rilis editor (1.4.0).
- [x] 4.2 Homepage:
  - `src/app/page.tsx` cabang `leafthrough` → `LeafThroughRenderer` (server) / `LeafThroughSite`;
  - jangan bungkus dengan `LayoutClient`/dock OS;
  - pertimbangkan skip `HomepageLoaderGate` atau pakai loader yang cocok.
- [x] 4.3 Preview:
  - `src/app/preview/[template]/page.tsx` metadata + switch `leafthrough`; `leafthrough` **tidak** dimasukkan `PREVIEW_SLUGS` karena route statis `/preview/leafthrough` sudah ada dan menang (menghindari generate ganda);
  - fallback artwork statis jika layout demo owner belum ada (route statis + case dinamis).
- [x] 4.4 Admin scope:
  - `TemplateScope` tambah `'leafthrough'`;
  - label “Majalah” di `templateScope.ts`;
  - audit `templateScope` app lain: app macOS tetap `['os-desktop']`; app konten relevan untuk majalah;
  - app Majalah hanya untuk `['leafthrough']`.
- [x] 4.5 Marketing:
  - `src/components/landing/templates.ts`: `orderable: true`;
  - update fitur: editor bebas, 24 halaman, blok teks/gambar/project, pratinjau 3D, mode teks;
  - `[x]` copy & `orderable: true`; `public/landing/leafthrough.webp` lama dipertahankan sementara;
  - `[ ]` screenshot baru dari layout demo 4.9 (setelah owner publish);
  - hero video slot `leafthrough` sudah ada; upload rekaman oleh owner (bukan agent).
- [x] 4.6 Purchase & gate:
  - `scripts/onboarding/template-purchase.ts`: blok aktivasi jika `deployedVersion < minBuild`;
  - test gate baru;
  - portal otomatis membaca registry; verifikasi daftar template di portal.
- [x] 4.7 Katalog D1:
  - pastikan `portfolio_templates` owner punya baris `leafthrough` (seed/backfill);
  - onboarding site baru otomatis dari `TEMPLATES`;
  - jangan menulis entitlement dari Worker klien.
- [x] 4.8 Docs:
  - `docs/operations/template-purchase-flow.md` tambah LeafThrough + minBuild;
  - `AGENTS.md` tambah bagian editor majalah (batas 24, draft/published, tanpa HTML, `templateScope`);
  - CHANGELOG entri rilis.
- [ ] 4.9 Build demo layout owner yang layak dijual (bukan scaffold kosong) dan publish. **Owner** — agent tidak menulis konten ke D1 owner tanpa izin. Sampai ini selesai, `/preview/leafthrough` memakai demo artwork statis dan `public/landing/leafthrough.webp` lama.

### Acceptance

- [x] `/checkout?template=leafthrough` menampilkan LeafThrough, bukan diam-diam template pertama. **Bukti:** `npm start` → HTTP 200, HTML memuat "LeafThrough".
- [x] Portal menolak aktivasi di build < `minBuild` dengan pesan jelas. **Bukti:** 6 test gate (1.3.104 blok, 1.4.0/1.4.1 lolos) + cermin `templateGateFor` di portal.
- [x] Site uji dengan `active_template_key='leafthrough'` **dilewati atas keputusan owner 2026-12-08** (produksi owner sudah smoke-tested; tidak ada order/deploy uji).
- [x] Admin site leafthrough hanya melihat app yang relevan + app Majalah. **Bukti:** test `filterZonesByTemplate(..., 'leafthrough')` + endpoint `/api/admin/site-template` meneruskan `leafthrough`.
- [x] `orderable: true` dan **sudah live di produksi 2026-12-08** (health `1.4.0`, Worker `15b98633`).
- [x] Test registry/portal/scope PASS. **Bukti:** 22 file / 155 test PASS (lihat Log Eksekusi).

### Jangan

- Jangan mengaktifkan penjualan sebelum editor + renderer publik stabil.
- Jangan mengubah harga tanpa keputusan owner.
- Jangan deploy storefront tanpa perintah owner.

---

## 11. FASE 5 — HARDENING, TEST PENUH, RILIS

### Task

- [x] 5.1 Audit keamanan editor: **lulus** (2026-12-08).
  - **XSS/HTML:** tidak ada `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`new Function` di `magazine-editor`, `templates/leafthrough`, `lib/magazine`, API, atau service. Teks dirender sebagai teks React. Latar gambar memakai `url("…")` hanya setelah `isSafeBackgroundImageUrl` (tolak kutip/backslash/newline; hanya `/…` non-`//` atau `http(s)`).
  - **URL:** `mediaUrlSchema` hanya `http:`/`https:` atau path root; `blockActionSchema` URL hanya `http(s)`, email divalidasi; background `image` memakai `mediaUrlSchema`. Link publik dibuka `noopener,noreferrer`.
  - **Media ownership:** `findForeignMediaIssues` menolak path `/sites/<site-lain>/…`; URL eksternal biasa tetap diizinkan by design. Bug percent-encoding rusak (`/sites/%/…`) yang dulu bisa `URIError` → 500 sudah diperbaiki menjadi 400 + test regresi.
  - **Payload:** batas `256 KB` dicek dari `request.text()` sebelum parse (413), 24 halaman × 40 blok, teks 2.000 karakter, `strictObject` menolak field asing.
  - **Auth/CSRF:** GET/PUT/POST memakai sesi admin (`validateSiteMutationRequest`) → 401; CSRF double-submit ditegakkan middleware untuk semua `/api/*` mutasi (path ini tidak ada di allowlist). D1 selalu parameterized (`?`). Audit log mencatat simpan/publish/reset tanpa data sensitif.
  - **Concurrency (residual risk):** `baseVersion` menolak simpan berurutan dari tab lain dengan 409. Cek-versi → tulis masih dua query terpisah, jadi dua PUT benar-benar simultan dengan versi sama bisa sama-sama lolos (last write wins). Dampak rendah untuk deployment 1 admin + autosave; dicatat untuk revisit bila kelak multi-editor.
- [x] 5.2 Uji beban 24 halaman: **lulus** (2026-12-08, Chromium headless, `html-to-image` + CSS `.lt-sheet` asli, 24 halaman × 6 blok, WebP q0.92, hasil 744×1024).
  - Desktop 1440×900: **1.848 ms** total (~77 ms/halaman), **897.850 B** (~877 KB), JS heap **1,55 MB**, 0 overflow.
  - Laptop 1280×800: **1.784 ms** total.
  - Mobile 390×844 + DPR 2 + CPU throttle 4×: **4.525 ms** total (~188 ms/halaman), heap **1,58 MB**, 0 overflow.
  - Catatan: benchmark sintetis memakai 4 gambar yang diulang; 24 foto unik dapat menambah waktu decode/encode. `useSheetCanvases` sudah mengosongkan canvas per halaman dan menyimpan blob WebP, bukan array canvas.
- [x] 5.3 Regression penuh: **lulus** (2026-12-08).
  - `npx tsc --noEmit` → **0 error**.
  - `npx eslint` pada seluruh path LeafThrough/magazine yang disentuh → **0 error / 0 warning**.
  - `npm test` → **173 file / 1.447 test PASS** (termasuk test baru Fase 5: media percent-encoding rusak dan Esc).
  - `npm run build` → **sukses**; route debug lama hilang, `/preview/leafthrough` tetap statis (5m/1y), `/checkout` dinamis.
  - `npm run cf:build` → lihat baris Log Eksekusi (build artefak OpenNext).
- [x] 5.4 Browser matrix: **lulus** (2026-12-08, Chromium Playwright headless).
  - **Publik** `/preview/leafthrough` (demo upstream): 1 canvas; Next `1/12` → `2–3/12` (desktop) dan `1/12` → `2/12` (mobile); Customize buka & **Esc tutup**; resize 1366×768 / 360×780; **0 console/page error**, 0 overflow.
  - **Produk** `LeafThroughSite` (scaffold 4 halaman lewat route uji sementara): ArrowRight `01/04` → `02–03/04`, ArrowLeft kembali `01/04`; **Baca teks** dan **Daftar halaman** buka & **Esc tutup**; 1440×900, 1280×800, 390×844; 0 error, 0 overflow. Route uji dihapus setelah verifikasi.
  - **Checkout** `/checkout?template=leafthrough`: HTTP 200, judul “Checkout”, memuat “LeafThrough”, 0 error, tanpa overflow.
  - **Auth:** `GET /api/admin/leafthrough` tanpa sesi → **401**; `/admin/desktop` → **307** ke login.
  - **Editor & publish:** interaksi drag/undo/autosave/409/publish/route API ditutup unit/component test (bukan browser karena butuh login + D1 nyata); lihat 5.3. Tombol keyboard demo upstream baru aktif setelah mode “global” dipilih — produk memakai `keyboard: 'global'` sejak awal.
- [x] 5.5 Dokumentasi final: **selesai 2026-12-08**.
  - tracker ini (status 🟢 semua fase agent),
  - INDEX 207,
  - CHANGELOG v1.4.0 (baris hardening),
  - AGENTS (bagian LeafThrough diperbarui),
  - operations/template-purchase-flow (§12),
  - catatan deploy + rollback (subseksi di atas).
- [x] 5.6 Version bump `src/lib/constants.ts` → `1.4.0` (dikerjakan lebih awal di Fase 4 agar gate build konsisten; CHANGELOG v1.4.0 sudah ada).
- [x] 5.7 Deploy **dilaksanakan 2026-12-08 atas perintah owner**:
  - backup D1 owner: `backups/d1/2026-12-08T05-01-37-077Z/d1-backup.json` (18 tabel, 89 baris).
  - `/api/health` produksi sebelum: **1.3.101** → sesudah: **1.4.0** (HTTP 200, D1 connected).
  - `npm run deploy` sukses; Worker `portfolio-os-template` Version ID `15b98633-f289-485d-8e10-34979468ece0`; upload 77 aset baru (9,4 dtk).
  - `npm run cf:bootstrap` sukses; katalog tersinkron: `os-desktop, infinite-canvas, spatial-gallery, leafthrough`.
  - Smoke: `/` 200 (27.986 B), `/preview/leafthrough` 200 (24.458 B), `/checkout?template=leafthrough` 200 (25.242 B, memuat “LeafThrough”), `/admin/login` 200, `/admin/desktop` **307** → login; preview 3 template lain 200; `/projects` 200.
  - Browser produksi 1440×900 & 390×844: 1 canvas, `1/12` → `2–3/12` (desktop) / `2/12` (mobile), checkout memuat LeafThrough, **0 console/page error, 0 overflow**.
- [x] 5.8 Verifikasi pasca-deploy: checkout & auth **sudah diverifikasi** (200/401/307 + browser); **site uji gladi dilewati atas keputusan owner 2026-12-08** — gladi masih v1.3.90 dan hanya memiliki `os-desktop`; verifikasi akan memerlukan deploy gladi + order uji. Tidak ada order uji yang dibuat.

### Acceptance

- [x] Semua gate lulus; angka test dicatat.
- [x] Tidak ada error console di halaman yang diuji.
- [x] Dokumen status 🟢 dan handoff final (5.5, 2026-12-08).
- [x] Deploy produksi 2026-12-08 (5.7) dengan perintah eksplisit owner; health sesudah = `1.4.0`.
- [x] 5.8 site uji gladi: **dilewati atas keputusan owner 2026-12-08** (produksi owner sudah smoke-tested; tidak ada order uji).

### Catatan deploy & rollback (5.7 sudah dieksekusi 2026-12-08; 5.8 site uji belum)

1. **Prasyarat:** `npm run pre-deploy` (menolak deploy bila `OWNER_MODE`/`NEXT_PUBLIC_OWNER_MODE` bukan `"true"`), `npm test`, `npm run build`, `npm run cf:build`, dan backup D1 owner.
2. **Katalog:** `npm run cf:bootstrap` (menjalankan `--apply-schema` + `syncTemplateCatalog`; harga baris lama tidak ditimpa). Lakukan sebelum/sesudah deploy agar baris `leafthrough` ada.
3. **Deploy owner:** `npm run deploy` (= pre-deploy check → `cf:build` → deploy Worker lewat wrapper `run-opennext-cloudflare-deploy.js`). Deploy klien tetap lewat portal `PENGELOLA_KLIEN.bat`, bukan dari sini.
4. **Smoke produksi:** `/api/health` harus `version = 1.4.0`; buka `/`, `/preview/leafthrough`, `/checkout?template=leafthrough`, `/admin/login`; cek console bersih dan tidak ada overflow di 390×844.
5. **Site uji:** provisioning/aktivasi `active_template_key='leafthrough'` lewat portal di akun uji (gladi), lalu cek homepage merender majalah (bukan os-desktop), editor Majalah muncul, publish dan tampil di publik.
6. **Rollback aplikasi:** deploy ulang commit v1.3.104 (`git checkout v1.3.104`/commit lama → `npm run deploy`). Data `site_settings` draft/published/version **tidak dihapus** oleh rollback; build lama mengabaikannya. Katalog `portfolio_templates` boleh tetap berisi baris `leafthrough` (tidak berbahaya untuk build lama), atau dihapus manual hanya atas keputusan owner.
7. **Rollback penjualan:** build ulang dengan `orderable: false` di `src/components/landing/templates.ts` lalu deploy. Tidak ada tombol runtime untuk mematikan checkout LeafThrough.

---

## 12. PETA FILE (RENCANA)

### Baru

| File | Fungsi |
|---|---|
| `src/types/magazine.ts` | Tipe dokumen & blok |
| `src/lib/magazine/schema.ts` | Validasi Zod + normalisasi |
| `src/lib/magazine/scaffold.ts` | Scaffold 4 halaman |
| `src/lib/services/magazineLayoutService.ts` | Draft/published/version di `site_settings` |
| `src/app/api/admin/leafthrough/route.ts` | GET/PUT draft |
| `src/app/api/admin/leafthrough/publish/route.ts` | Publish |
| `src/app/api/admin/leafthrough/reset/route.ts` | Reset published/scaffold |
| `src/components/templates/leafthrough/MagazineSheet.tsx` | Satu halaman dari dokumen |
| `src/components/templates/leafthrough/MagazineBlock.tsx` | Render semua tipe blok |
| `src/components/templates/leafthrough/MagazineDocument.tsx` | Kumpulan `.lt-sheet` |
| `src/components/templates/leafthrough/LeafThroughSite.tsx` | Pengalaman publik (client) |
| `src/components/templates/leafthrough/LeafThroughRenderer.tsx` | Wrapper server (opsional) |
| `src/components/admin/magazine-editor/*` | Editor, strip, kanvas, palette, inspector, hooks |
| `src/app/admin/desktop/panels/MagazineEditorPanel.tsx` | Panel admin |

### Diubah

| File | Perubahan |
|---|---|
| `src/components/templates/leafthrough/leafthrough.css` | Gaya halaman dokumen, editor, hotspot, mode teks |
| `src/components/templates/leafthrough/WorkDrawer.tsx` | Cherry-pick dari arsip, sesuaikan tipe |
| `src/components/templates/leafthrough/useSheetCanvases.ts` | Blob + pembersihan canvas |
| `src/app/admin/desktop/registry.ts` | App Majalah |
| `src/app/admin/desktop/WindowContentRenderer.tsx` | Mapping panel |
| `src/app/admin/desktop/types.ts` | `TemplateScope` + `leafthrough` |
| `src/app/admin/desktop/templateScope.ts` | Label |
| `src/lib/templates/registry.ts` | Template + `minBuild` |
| `src/app/page.tsx` | Renderer homepage |
| `src/app/preview/[template]/page.tsx` | Preview |
| `src/components/landing/templates.ts` | `orderable`, copy |
| `scripts/onboarding/template-purchase.ts` | Gate versi |
| `src/lib/constants.ts` | Versi rilis |
| `AGENTS.md`, `CHANGELOG.md`, `docs/operations/template-purchase-flow.md` | Dokumentasi |
| `docs/tracker/INDEX_TRACKER.md` | Entri tracker |

### Diarsipkan (bukan dihapus permanen)

- `archive/leafthrough-d1`: `pages.tsx`, `useSheetCanvases.ts`, `WorkDrawer.tsx`, `WorkListDialog.tsx`, test katalog, log 205/206.
- `docs/tracker/logs/arsip/`: salinan log 205/206 di `main`.

---

## 13. GATE TEST & VERIFIKASI

### Perintah rutin

```powershell
# Type & lint
npx tsc --noEmit
npx eslint src/components/templates/leafthrough src/components/admin/magazine-editor src/lib/magazine src/app/api/admin/leafthrough

# Test terarah
npx vitest run src/components/templates/leafthrough src/components/admin/magazine-editor src/lib/magazine

# Test penuh (sebelum rilis)
npm test
```

### Browser

- Desktop 1440×900 (utama), 1280×800.
- Mobile 390×844.
- Cek: 0 console error, 0 page error, tidak ada overflow horizontal.
- Editor: drag, resize, snap, undo/redo, page ops, publish, reset.
- Publik: spread, drag, hotspot, drawer, URL/email, mode teks, mobile.
- 24 halaman: waktu load dan memori dicatat di log.

### Definisi “selesai satu fase”

- Semua checkbox fase tercentang (atau sisa dicatat sebagai handoff).
- Gate test lulus.
- Papan Status + Log Eksekusi + Handoff Terakhir diperbarui.
- Commit terpisah dengan pesan jelas.

---

## 14. PROTOKOL DOKUMENTASI SETIAP FASE

Setelah satu fase selesai, lakukan **semua** ini:

1. **Dokumen ini**
   - ubah status fase di Papan Status,
   - centang task,
   - tambah baris Log Eksekusi,
   - tulis Handoff Terakhir,
   - tambah catatan bug/keputusan baru bila ada.
2. **`docs/tracker/INDEX_TRACKER.md`**
   - pastikan entri 207 ada dan statusnya sesuai,
   - entri 205/206 menunjuk ke `arsip/` dengan status “dibatalkan/diarsipkan”,
   - pindahkan penanda **TERBARU** ke entri terbaru.
3. **`CHANGELOG.md`**
   - hanya saat rilis/fase 4–5, satu entri versi `1.4.0` di baris paling atas.
4. **`AGENTS.md`**
   - saat Fase 4: tambah aturan editor majalah (batas 24 halaman, draft/published, tanpa HTML, format 744×1024, `templateScope`).
5. **`docs/operations/template-purchase-flow.md`**
   - saat Fase 4: LeafThrough orderable, `minBuild`, alur aktivasi.

---

## 15. RISIKO & GUARDRAIL

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Scope creep (rich text, rotasi, grouping, animasi) | Minggu bertambah | Semua di luar MVP; tolak dulu |
| 24 halaman terlalu berat di mobile | Load lambat / crash | Blob + ukur; turunkan batas bila perlu |
| Klien membuat layout berantakan | Support naik | Preset, batas blok, reset, validasi |
| Teks raster tidak bisa diselect | Keluhan aksesibilitas/SEO | Mode baca teks wajib |
| Font kustom | Snapshot lambat | Font sistem di v1 |
| Hotspot membunuh drag | Majalah terasa rusak | Jangan tangkap `pointerdown`; ambang klik |
| Dua tab menimpa draft | Kehilangan kerja | `baseVersion` + konflik |
| Menjual sebelum siap | Pembeli kecewa | Fase 4 lulus kode; jangan deploy sebelum Fase 5 + perintah owner |
| Deploy tanpa izin | Risiko produksi | Tunggu perintah owner |
| `git clean -fd` | Dokumen tracker hilang | Commit dokumen segera setelah Fase 0 |

---

## 16. LOG EKSEKUSI

| Tanggal | Fase | Agent | Status | Ringkasan | File/commit | Verifikasi | Next |
|---|---|---|---|---|---|---|---|
| 2026-12-06 | — | agent | 📝 Dokumen | Tracker fase dibuat; log 205/206 disalin ke `arsip/`; belum ada kode diubah | `docs/tracker/logs/fitur_leafthrough_editor_majalah_2026_12_06.md`, `docs/tracker/logs/arsip/` | Baca ulang dokumen | Jalankan Fase 0 |
| 2026-12-06 | 0 | agent | 🟢 Selesai | Branch `archive/leafthrough-d1` dibuat di `e85dfb9`, lalu `git reset --hard 9599a88^` → `a95ca36` (v1.3.104). Baseline terverifikasi: 12 PNG, `artwork.ts` ada, `pages.tsx`/`useSheetCanvases.ts`/`WorkDrawer.tsx` hilang, versi `1.3.104`. INDEX 205/206/207 ditambahkan | `docs/tracker/INDEX_TRACKER.md`, dokumen ini, `docs/tracker/logs/arsip/` | `vitest leafthrough` 3/3 PASS; `/preview/leafthrough` HTTP 200 | Fase 1 |
| 2026-12-07 | 1 | agent | 🟢 Selesai | Audit + perbaiki WIP Fase 1 (`schema.ts` validasi background/URL/unique ID/clamp, `magazineLayoutService.ts` guard media site, `MagazineBlock`/`Sheet`/`Document` mode `editor`/`public` + bersih eslint), tambah `/admin/debug/leafthrough` dan 5 suite test baru | `src/types/magazine.ts`, `src/lib/magazine/*`, `src/lib/services/magazineLayoutService.ts`, `src/app/api/admin/leafthrough/*`, `src/app/admin/debug/leafthrough/page.tsx`, `src/components/templates/leafthrough/*`, tracker + INDEX | `tsc` 0; `eslint` 0 error/0 warning; `vitest` 6 file / 28 test PASS; Chromium rasterisasi `744×1024` WebP `7.324` B | Fase 2 |
| 2026-12-07 | 2 | agent | 🟢 Selesai | Bangun Editor Majalah Freeform MVP (Framer-style): registrasi app `Majalah` (`templateScope: ['leafthrough']`), 3-pane studio, snap guides ±6 px, 8 resize handles + `Shift` aspect, inline edit teks, picker media R2 + project + kontak, undo/redo 50 langkah, autosave 1,5 dtk + konflik 409, fullscreen, 4 suite test baru | `src/app/admin/desktop/*`, `src/app/admin/system/magazine/page.tsx`, `src/app/api/admin/site-template/route.ts`, `src/lib/magazine/{bindings,editorOps}.ts`, `src/components/admin/magazine-editor/*` | `tsc` 0; `eslint` 0 error/0 warning; `vitest` 13 file / 66 test PASS | Fase 3 |
| 2026-12-07 | 3 | agent | 🟢 Selesai | Publik 3D `LeafThroughSite` + `LeafThroughRenderer`, `WorkDrawer` dari arsip, `useSheetCanvases` blob WebP + cleanup canvas, hotspot non-blocking (`≤6 px`), `PreviewDialog` 3D nyata di editor, `transcript.ts` + Mode Baca Teks + Daftar Halaman + mobile responsif, hubungkan `/preview/leafthrough` ke `getPublishedMagazine()` | `src/lib/magazine/transcript.ts`, `src/components/templates/leafthrough/{WorkDrawer,useSheetCanvases,LeafThroughSite,LeafThroughRenderer}.tsx`, `leafthrough.css`, `PreviewDialog.tsx`, `MagazineEditor.tsx`, `src/app/preview/leafthrough/page.tsx`, 3 suite test baru | `tsc` 0; `eslint` 0; `vitest` 11 file / 41 test PASS; Chromium 24 hal `1.618 ms` (`160 KB`, `9,5 MB` heap, 0 overflow) | Fase 4 |
| 2026-12-07 | 4 | agent | 🟢 Selesai (kode) | LeafThrough masuk `TEMPLATES` + `minBuild=1.4.0`; homepage tanpa chrome OS (renderer di-import dinamis); preview statis + case dinamis; `TemplateScope 'leafthrough'` + app Majalah pindah ke zone Konten; `orderable: true` + copy baru; gate portal & cermin UI; `cf:bootstrap` sync katalog owner; versi `1.4.0`; CHANGELOG/AGENTS/operations diperbarui. Sisa owner: 4.9 demo layout + screenshot | `691442d` + `4031da6` (25 file) | `tsc` 0; `eslint` 0 error; `vitest` 22 file / 155 test PASS; `npm run build` OK; smoke `npm start`: `/api/health` v1.4.0, `/preview/leafthrough` 200 (24.091 B), `/checkout?template=leafthrough` 200 + memuat LeafThrough | Fase 5 + 4.9 owner |
| 2026-12-08 | 5 | agent | 🟢 Selesai (5.1–5.6) | Audit keamanan (XSS/URL/media/payload/auth/CSRF/concurrency) + fix `URIError` percent-encoding → 400 + test regresi; benchmark 24 halaman (desktop 1.848 ms / mobile CPU 4× 4.525 ms, heap ~1,6 MB, 0 overflow); regression penuh `tsc`/`eslint`/`npm test` 173 file 1.447 test/build; browser matrix publik/produk/checkout/auth + fix Esc panel demo + test Esc; hapus route debug `/admin/debug/leafthrough`; dokumentasi final (tracker/INDEX/CHANGELOG/AGENTS/operations). 5.7–5.8 menunggu perintah deploy owner | `src/lib/services/magazineLayoutService.ts`, `LeafThroughDemo.tsx`, test baru, `src/app/admin/debug/leafthrough/` dihapus, CHANGELOG/AGENTS/operations/tracker | `tsc` 0; `eslint` 0; `vitest` 173 file / 1.447 test PASS; `npm run build` sukses (route debug hilang, `/preview/leafthrough` statis); browser matrix 0 error/0 overflow; auth 401/307 | 4.9 owner + deploy 5.7–5.8 |
| 2026-12-08 | 5.7 | agent | 🟢 Deployed | Perintah owner: backup D1 (18 tabel, 89 baris) → `npm run deploy` sukses (Worker `15b98633-f289-485d-8e10-34979468ece0`) → `npm run cf:bootstrap` (katalog + leafthrough) → smoke produksi. Health 1.3.101 → **1.4.0**. Semua route 200; browser desktop/mobile 0 error/0 overflow | `backups/d1/2026-12-08T05-01-37-077Z/`, worker `portfolio-os-template`, tracker + INDEX | `/api/health` 1.4.0; `/` 27.986 B; `/preview/leafthrough` 24.458 B; checkout 25.242 B; `/admin/desktop` 307; 3 preview lain 200 | 5.8 site uji (keputusan owner) + 4.9 owner |
| 2026-12-08 | 5.8 | agent | 🟢 Dilewati (owner) | Owner memilih melewati verifikasi site uji gladi: gladi tetap v1.3.90 + `os-desktop`; tidak ada deploy gladi, entitlement, atau order uji. Checkout & auth produksi sudah diverifikasi di 5.7 | tracker + INDEX | Keputusan owner dicatat | 4.9 owner (demo + screenshot) |
| 2026-12-08 | 1.4.1 | agent | 🟢 Selesai (lokal) | Owner tidak melihat app Majalah di panel admin lokal karena `sites.active_template_key='os-desktop'` dan `templateScope: ['leafthrough']`. Tambah flag `ownerVisible` + mode owner pada filter; app Majalah kini terlihat di deployment owner semua template, klien tidak berubah. Versi `1.4.1` + CHANGELOG | `src/app/admin/desktop/{types,templateScope,registry,useAdminDesktop,WindowContentRenderer}.ts(x)`, 2 test, `CHANGELOG.md`, `src/lib/constants.ts`, AGENTS, tracker | `vitest` 4 file / 34 test PASS; `tsc` 0; `eslint` 0; `npm run build` belum dijalankan (dev server owner aktif di port 3000, guard build menolak) | deploy 1.4.1 menunggu perintah owner |

---

## 17. HANDOFF TERAKHIR

> Diisi ulang setiap sesi berhenti. Jangan hapus riwayat Log Eksekusi.

**Tanggal:** 2026-12-08
**Fase:** 5.1–5.7 selesai & **rilis 1.4.0 sudah di-deploy ke produksi**; 5.8 **dilewati atas keputusan owner**. Patch **1.4.1** (ownerVisible app Majalah) selesai di lokal, belum deploy. Sisa: 4.9 demo (owner).
**Status:** Produksi `https://makeitbetter.my.id` melaporkan versi **1.4.0**; health, homepage, preview, checkout, login, dan tiga preview template lain 200. `orderable: true` aktif di storefront. Gladi tetap v1.3.90 + `os-desktop` (tidak diubah). Kode lokal = `1.4.1`.

**Yang selesai di Fase 5 (2026-12-08):**
- **5.1 Audit keamanan:** tidak ada `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`new Function`/`document.write` di jalur majalah; teks plain-text React, skema Zod ketat (`strictObject`, teks ≤2.000, warna regex), URL hanya `http(s)`/root-relative/email, `isSafeBackgroundImageUrl` menolak kutip/backslash/newline sebelum CSS `url()`. Guard media menolak `/sites/<site-lain>/…`; bug percent-encoding rusak (`/sites/%/…`) yang bisa `URIError` → 500 **diperbaiki jadi 400** + test regresi. Payload 256 KB (413 sebelum parse), maks 24 halaman × 40 blok, auth sesi admin (401), CSRF global middleware, query D1 parameterized, audit log tanpa data sensitif. Risiko residual diterima: CAS versi `baseVersion` bukan atomik (dua PUT benar-benar simultan bisa last-write-wins; dampak rendah untuk 1 admin).
- **5.2 Uji beban 24 halaman** (Chromium headless, `html-to-image` + CSS `.lt-sheet` asli, WebP q0.92, 744×1024): desktop 1440×900 **1.848 ms** (~77 ms/hal), laptop 1280×800 **1.784 ms**, mobile 390×844 DPR 2 + CPU 4× **4.525 ms** (~188 ms/hal); total **897.850 B**, heap **~1,6 MB**, 0 overflow. Benchmark sintetis memakai 4 gambar berulang.
- **5.3 Regression penuh:** `tsc` 0 error; `eslint` 0 error/0 warning pada semua path LeafThrough/magazine; **`npm test` 173 file / 1.447 test PASS**; `npm run build` sukses (route debug hilang, `/preview/leafthrough` statis).
- **5.4 Browser matrix** (Playwright, `npm start`): publik `/preview/leafthrough` 1440×900 / 1280×800 / 390×844 → 1 canvas, navigasi halaman, Customize + **Esc**, resize, **0 console/page error**, 0 overflow. Produk `LeafThroughSite` (scaffold via route uji sementara, sudah dihapus): ArrowRight/ArrowLeft, Baca teks + Esc, Daftar halaman + Esc, 0 error. `/checkout?template=leafthrough` 200 memuat LeafThrough. Auth: `GET /api/admin/leafthrough` 401, `/admin/desktop` 307.
- **5.5 Dokumentasi:** tracker ini 🟢, INDEX 207, CHANGELOG v1.4.0 (baris hardening), AGENTS (LeafThrough section), operations §12, catatan deploy/rollback.
- **5.6 Versi:** `src/lib/constants.ts` dan CHANGELOG `1.4.0`.
- **5.7 Deploy produksi (perintah owner 2026-12-08):** backup D1 owner `backups/d1/2026-12-08T05-01-37-077Z/d1-backup.json` (18 tabel, 89 baris) → `npm run deploy` sukses (Worker `portfolio-os-template`, Version ID `15b98633-f289-485d-8e10-34979468ece0`) → `npm run cf:bootstrap` sukses (katalog: os-desktop, infinite-canvas, spatial-gallery, leafthrough) → smoke produksi.
- **5.8 (keputusan owner 2026-12-08):** verifikasi site uji gladi **dilewati**. Gladi tetap v1.3.90 + `os-desktop`; tidak ada deploy, entitlement, atau order uji yang dibuat. Checkout & auth produksi sudah tercakup di 5.7.
- **Patch 1.4.1 (2026-12-08):** owner melaporkan app Majalah tidak terlihat di panel admin lokal karena site owner masih `active_template_key='os-desktop'`. Ditambahkan flag `ownerVisible` + parameter `ownerMode` pada filter template; app Majalah kini tampil di deployment owner untuk semua template, klien tetap tersaring. Test 3 file / 28 PASS; `tsc`/`eslint` 0. Belum deploy.
- **Poles UI editor (2026-12-08, masih 1.4.1):** toolbar jadi satu baris 48 px (judul + nomor halaman, grup undo/redo/zoom, Guides, status autosave, Pratinjau, Publish, layar penuh, menu Aksi lain); panel kiri 236 px dengan segmented control Halaman/Layer; panel kanan **300 px** (mengganti kelas tidak valid `w-76`) berisi palet 4 kolom + inspector; kanvas `#f5f5f7` bertitik dengan bayangan halaman berlapis dan handle biru Apple. Semua tombol ikon tidak lagi memakai background hover/aktif — hanya warna/opasitas ikon. Ikon folder app admin juga hanya meredupkan glyph (tile pastel tetap). Aksi halaman/layer muncul saat hover atau dipilih; scrollbar panel dibuat tipis. Dialog pratinjau & pemilih media diselaraskan. **Latar halaman gambar:** inspector kini menampilkan thumbnail, tombol Ganti, dan tombol hapus (kembali ke kertas). Kontrak test (nama aksesibel/teks) tidak berubah: 7 file / **39 test** PASS, `tsc`/`eslint` 0.
- **Kebersihan rilis:** route debug `/admin/debug/leafthrough` dihapus; panel pengaturan & dialog kode demo LeafThrough bisa ditutup dengan Esc (+ test).

**Bukti verifikasi (lokal + produksi):**
- `npx tsc --noEmit` → 0 error; `npx eslint` path terdampak → 0 error/0 warning.
- Targeted desktop+editor (2026-12-08): **7 file / 39 test PASS** (kontrak `Halaman (4/24)`, tombol blok, `Publish`, `Konflik — Muat Ulang`, label section, `#experience`, plus test pratinjau/hapus latar gambar).
- **Verifikasi visual (2026-12-08, Chrome owner 1920×911):** app Majalah terbuka dari desktop admin; toolbar/panel/kanvas tampil sesuai desain; layer terpilih menampilkan inspector blok; hover ikon folder app **tanpa** background/border (hanya glyph meredup). `npm run build` tidak dijalankan karena dev server owner aktif di port 3000 (hindari tabrakan `.next`).
- `npm test` → **173 file / 1.447 test PASS**; `npm run build` sukses.
- **Produksi sebelum deploy:** `/api/health` = `1.3.101`; **sesudah** = `1.4.0` (D1 connected).
- **Produksi HTTP:** `/` 200 (27.986 B), `/preview/leafthrough` 200 (24.458 B), `/checkout?template=leafthrough` 200 (25.242 B, memuat “LeafThrough”), `/admin/login` 200, `/admin/desktop` **307** → login, `/preview/os-desktop|infinite-canvas|spatial-gallery` 200, `/projects` 200.
- **Produksi browser:** 1440×900 & 390×844 → 1 canvas, `1/12` → `2–3/12` (desktop) / `2/12` (mobile), checkout tanpa overflow, **0 console/page error**.

**Yang belum / sisa:**
- **4.9 (owner):** susun demo layout majalah layak jual di editor admin, publish, lalu ganti `public/landing/leafthrough.webp`. Agent tidak menulis konten ke D1 owner tanpa izin. Landing saat ini masih memakai screenshot artwork lama.
- **Deploy 1.4.1 (owner):** patch `ownerVisible` sudah di lokal; produksi masih `1.4.0`. Deploy hanya setelah owner memerintahkan.
- **5.8:** dilewati atas keputusan owner; tidak ada tindakan lanjutan. Jika kelak ingin diuji, perlu deploy gladi 1.4.0 + entitlement lewat portal (membuat order uji) — jangan `--force`/SQL manual.

**Peringatan untuk agent berikutnya:**
1. Baca Bab 0; jangan mulai dari nol.
2. Rilis 1.4.0 **sudah live**; kode lokal `1.4.1` belum deploy. Jangan deploy tanpa perintah owner.
3. Jangan mengubah D1 owner produksi untuk 4.9 tanpa izin; gunakan site uji/gladi.
4. Jangan hapus branch `archive/leafthrough-d1`; jangan cherry-pick masonry `pages.tsx`.
5. Jika menambah kolom/tabel bersama, sinkronkan `SHARED_SCHEMA_QUERIES` dan `D1_SCHEMA_QUERIES`.
6. Rollback aplikasi = deploy ulang commit v1.3.104; data `site_settings` draft/published/version tidak dihapus dan diabaikan build lama.

**3 langkah berikutnya:**
1. Owner menyelesaikan 4.9 (demo layout + screenshot baru) memakai app Majalah yang kini terlihat di panel owner.
2. Jika owner setuju, deploy patch `1.4.1` agar `ownerVisible` juga aktif di produksi.
3. Jika owner ingin uji klien: deploy gladi 1.4.1 + catat entitlement lewat portal (order uji), lalu verifikasi homepage/editornya.

---

## 18. BLOK INDEX YANG SUDAH DITAMBAHKAN (arsip Fase 0 ✅)

Status: **sudah dieksekusi** pada 2026-12-06. Blok di bawah disimpan sebagai referensi; `docs/tracker/INDEX_TRACKER.md` sudah memuat entri 205–207 di akhir file.

Tempel di akhir `docs/tracker/INDEX_TRACKER.md` (setelah entri 204, karena 205–206 kembali ke arsip):

```markdown
205.  **[LeafThrough: Demo Library → Template Portofolio Berisi Data D1 (v1.3.105, 2026-12-05) — DIARSIPKAN](file:///C:/Users/USER/Documents/tamplate-portofolio/docs/tracker/logs/arsip/fitur_leafthrough_template_data_d1_2026_12_05.md)**
      - _Status:_ 🗄️ Dibatalkan & diarsipkan 2026-12-06 (revert total ke artwork statis). Kode ada di branch `archive/leafthrough-d1`.
      - _Isi:_ Arsip percobaan halaman flipbook dari data D1 sebelum diganti editor majalah freeform.

206.  **[LeafThrough: Katalog Masonry, Hotspot Karya, & Drawer Cerita (v1.3.106, 2026-12-06) — DIARSIPKAN](file:///C:/Users/USER/Documents/tamplate-portofolio/docs/tracker/logs/arsip/fitur_leafthrough_katalog_masonry_2026_12_06.md)**
      - _Status:_ 🗄️ Dibatalkan & diarsipkan 2026-12-06. Kode ada di branch `archive/leafthrough-d1`.
      - _Isi:_ Arsip masonry 3 kolom + hotspot + drawer; tidak dipakai di `main`.

207.  **[LeafThrough: Editor Majalah Freeform + Upgrade Template (rencana, target v1.4.0, 2026-12-06)](file:///C:/Users/USER/Documents/tamplate-portofolio/docs/tracker/logs/fitur_leafthrough_editor_majalah_2026_12_06.md)** ⬅️ **TERBARU**
      - _Status:_ 🟡 Fase 0 belum dijalankan — dokumen fase/tracker lengkap, belum ada kode editor. Revert total ke artwork statis + arsitektur editor freeform 744×1024 (maks 24 halaman, publish genap, blok teks/gambar/project/kontak, template akan dijual dengan gate build).
      - _Isi:_ Sumber kebenaran rencana 6 fase (arsip/revert → fondasi dokumen → editor → publik 3D → upgrade template → rilis). Wajib dibaca agent berikutnya; berisi protokol handoff & token habis.
```

---

## 19. CATATAN PENUTUP

- Dokumen ini sengaja panjang supaya agent lain tidak perlu menebak.
- Jika ada keputusan baru, **tambahkan di Bab 2** dan catat tanggalnya; jangan menghapus keputusan lama tanpa alasan.
- Jika rencana berubah, tulis “SUPERSEDED” pada bagian lama dan tunjuk bagian baru.
- Kesuksesan bukan “editor bisa dibuka”, tetapi **klien bisa menyusun, publish, dan pengunjung bisa membalik majalah tanpa bug**.
