# Infinite Canvas — Semua CRUD Konten di Dalam Builder (v1.5.1)

**Tanggal:** 2026-12-14
**Status:** ✅ Selesai & terverifikasi lokal + smoke test browser — `tsc` 0, `eslint src` 0, **181 file / 1502 test PASS**. **Belum commit, belum deploy.**
**Worktree aktif:** `C:\Users\USER\.local\share\opencode\worktree\91c32c\sunny-knight` (OpenCode).

## Permintaan owner

> "aku ingin semua CRUD infinity canvas dalam builder"

Melanjutkan v1.5.0 (builder Canvas draft/publish) yang masih uncommitted di worktree utama Command Code. Pekerjaan v1.5.0 disalin ke worktree OpenCode ini lebih dulu (52 file disalin + 1 file lama dihapus), lalu v1.5.1 dikerjakan di atasnya.

## UX builder

- Header builder mendapat segmented utama **Kanvas | Konten**. Tab Kanvas tetap memuat toolbar lama; toolbar hanya tampil di tab Kanvas agar tab Konten tenang.
- Tab **Konten** = sidebar kiri 7 menu: **Karya, Profil, Skills, Pengalaman, Kontak, Testimoni, Loader**.
- Area kanan merender panel admin existing secara langsung (dynamic import `ssr:false`) di satu scroll container (`min-h-0 flex-1 overflow-y-auto`, `data-lenis-prevent`, `data-canvas-content-scroll`). Tidak ada window/portal baru dan tidak ada nested scroll.
- Panel konten memakai API dan cache existing (`ADMIN_QUERY_KEYS`), jadi data yang sama dengan app lama.
- Tombol **Edit konten project** di Inspector tetap membuka `ProjectForm`; tab Karya menyediakan CRUD penuh (create/delete/reorder/upload).

## Satu sumber CRUD

Tujuh app admin lama diberi `templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough']` sehingga hilang dari desktop admin saat template aktif `infinite-canvas`:

`projects`, `profile`, `experience`, `skills`, `notifications`, `contacts`, `loader`.

App `canvas` tetap `templateScope: ['infinite-canvas']` (+ `ownerVisible: true`). Template lain tidak berubah.

## File berubah

**Baru**
- `src/components/admin/canvas-editor/ContentWorkspace.tsx` — sidebar + dynamic panel + satu scroll container.

**Diubah**
- `src/components/admin/canvas-editor/CanvasEditor.tsx` — tab Kanvas/Konten, toolbar kondisional, `useConfirm()` untuk reset.
- `src/app/admin/content/experience/AdminExperienceClient.tsx` — prop `hideHeader`.
- `src/app/admin/communications/contacts/AdminContactClient.tsx` — prop `hideHeader`.
- `src/app/admin/communications/notifications/AdminTestimonialClient.tsx` — scroll ke form lewat container lokal (fallback `window.scrollTo` di halaman lama).
- `src/app/admin/desktop/registry.ts` — `templateScope` 7 app.
- `src/app/admin/desktop/registry.test.ts` — assertion scope baru.
- `src/components/admin/canvas-editor/__tests__/CanvasEditor.test.tsx` — mock 7 panel + 2 test tab Konten.
- `src/data/experience.json` — 6 `id` fallback (fix warning React key saat placeholder panel Pengalaman).
- `src/app/admin/system/components/LoaderManagerForm.tsx` — track switch Loader dipisah dari tombol (pil 56×28, touch target 44px).
- `src/app/admin/system/ai/page.tsx` — perbaikan bentuk yang sama untuk switch Asisten AI (pil 44×24).
- `src/lib/constants.ts` — `APP_VERSION` 1.5.1.
- `CHANGELOG.md` — entri 1.5.1.
- `docs/tracker/INDEX_TRACKER.md` — entri 215.

## Bukti

- `npx tsc --noEmit` → 0 error.
- `npm run lint` (`eslint src`) → 0 error.
- `npm test` → **181 file / 1502 test PASS** (baseline v1.5.0 181/1499 + 2 test tab baru; 1 test constants sempat gagal sebelum CHANGELOG 1.5.1 ditambahkan, lalu lolos).
- Targeted: `CanvasEditor.test.tsx` + `registry.test.ts` → **16 test PASS**.
- **Smoke test browser** (`npm run dev` + login owner di `localhost:3000`):
  - Buka Canvas → tab **Konten** → panel **Karya** tampil dengan kartu project + tombol Tambah Project.
  - Profil, Skills, Pengalaman, Kontak, Testimoni, Loader semuanya memuat data D1 asli; tidak ada error console (kecuali warning React key yang lalu diperbaiki).
  - Klik **Edit** pada Testimoni → scroll container builder bergeser ke form (`scrollTop` 0 → 235), bukan window.
  - Kembali ke **Kanvas** → toolbar editor muncul lagi, kartu/state utuh.
  - Inspector kartu → **Edit konten project** membuka `ProjectForm` (modal "Edit: Promo Streaming…"), lalu Batal menutupnya.
  - **Toggle switch Loader** terukur: tombol 56×44 (touch target), track pil 56×28 `border-radius: 9999px`, knob 20×20 — bentuk pil benar (sebelumnya track ikut 56×44 karena `min-height: 44px` global).
  - Label scope app di desktop admin ikut berubah: 7 app lama berlabel "macOS + Spatial + Majalah saja", Canvas "Canvas saja" (template aktif saat uji = `os-desktop`, jadi app lama memang masih tampil; penyembunyian di `infinite-canvas` dijaga unit test `registry`).

## Batasan / lanjutan

- App lama kini **tidak muncul** di desktop admin template `infinite-canvas`; akses langsung via URL tetap ada (route tidak dihapus). Ini disengaja agar satu sumber edit.
- Panel konten tetap memakai tampilan panel existing (gaya admin lama); belum diseragamkan ke visual builder.
- `.env.local` disalin dari worktree utama ke worktree ini (gitignored) agar dev server + login admin bisa dipakai untuk smoke test. Sesi admin = cookie `site_user_token` per-origin `localhost:3000`, bukan per-worktree.
- Deploy menunggu izin owner.
