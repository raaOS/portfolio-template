# Handoff: Pindah Kerja OpenCode (Worktree) ke Command Code

> **Status:** ✅ Transplanted & gate penuh PASS (`tsc` 0, `eslint` 0, vitest **175/175 file** PASS) — **belum di-commit**
> **Tanggal:** 10 Desember 2026
> **Tipe:** Pemulihan kerja lintas-tool (bukan fitur/bugfix template)

---

## 1. Latar belakang

Owner memakai OpenCode dan kehabisan kuota di tengah sesi, lalu bertanya cara melanjutkan kerjaan yang tertunda di Command Code. Penelusuran `~/.local/share/opencode/opencode.db` (SQLite, tabel `session_v2` / `session_message` / `session_part`) menunjukkan sesi hari itu berjalan di **git worktree terpisah** di `~/.local/share/opencode/worktree/91c32c/<nama>`, bukan di folder repo utama. Semua perubahan worktree **uncommitted** di detached HEAD.

## 2. Sumber kerja

| Worktree | Isi | Status saat ditemukan |
|---|---|---|
| `lucky-lagoon` | `unslop-anything` restyle UI admin/OS (92 file) + `AGENTS.md` + `INDEX_TRACKER.md` + 3 file baru (`docs/agent-context/11_UI_UX_DESIGN_RULES.md`, `.unslop-anything/chart.md`, log setup) | terpotong 23:02–23:17 WIB; sudah ditambah entri tracker #15 |
| `stellar-harbor` | perf wallpaper HP (5 file diubah + 3 file baru: `wallpaperPlayback.ts`, test, log perf) | sudah selesai (`tsc`/`eslint`/vitest PASS), belum deploy (v1.4.2) |
| `jolly-forest` | — | bersih |

Cara pindah: `git -C <worktree> add -N .` → `git diff --binary --output=<patch>` → `git apply --3way` di repo utama. Patches disimpan sementara di scratchpad sesi (bukan di repo).

## 3. Kerusakan yang harus diperbaiki saat transplant

1. **28 komentar `{/* unslop-anything-ignore ... */}` di 17 file** — dipasang sebagai sibling JSX sebelum elemen root sehingga **syntax error** di 5 file (`MediaPickerModal`, `NonOSChrome`, `UIOverlaysLayer`, `LeafThroughSite`, `SpatialProjectModal`). Detektor hanya mendukung `unslop-anything-ignore <rule-id>` di baris yang sama, jadi anotasi itu tidak berfungsi. **Semua 28 dihapus**; perubahan fungsional (aria-label, `focus-visible`, gate video, dpr) dipertahankan.
2. **`CanvasCard.tsx:71`** — `buildTenantProjectDetailHref({ slug })` → `buildTenantProjectDetailHref(pathname, item.project.slug)` (signature salah, TS2554).
3. **`ErrorBoundary.test.tsx`** — copy fallback sengaja diganti dari "Something went wrong" (generik/apologetik, dilarang aturan anti-slop) ke "This page failed to load", jadi assertion tes disesuaikan.

## 4. Bentrok yang di-merge manual

3 file `magazine-editor` (`Inspector.tsx`, `MagazineEditor.tsx`, `PreviewDialog.tsx`) sudah punya perubahan belum-commit di repo utama (dari sesi Command Code sebelumnya). Perubahan worktree hanya kecil (aria-label + `focus-visible:ring`), jadi di-merge manual ke versi repo utama — **tidak ada kerja yang hilang**. `PreviewDialog.tsx` hanya berisi komentar ignore (sudah dihapus). Backup file sebelum merge: scratchpad `backup-main-magazine/`.

## 5. File yang dimodifikasi / ditambahkan (ringkas)

- Baru: `src/components/os/ui/wallpaperPlayback.ts`, `src/components/os/ui/__tests__/wallpaperPlayback.test.ts`, `docs/tracker/logs/perf_mobile_wallpaper_dpr_2026_12_10.md`, `docs/tracker/logs/setup_unslop_skill_design_rules_2026_12_10.md`, `docs/agent-context/11_UI_UX_DESIGN_RULES.md`, `.unslop-anything/chart.md`
- Diubah: 97 file (`src/app/admin/**`, `src/components/**`, `src/dictionaries/{id,en}.ts`, `src/lib/constants.ts` v1.4.2, `AGENTS.md`, `CHANGELOG.md`, `docs/tracker/INDEX_TRACKER.md`, `next-env.d.ts`)
- Total `git status`: 107 entri (semua masih **uncommitted**)

## 6. Verifikasi

- `npx tsc --noEmit` → **0 error**
- `npx eslint src` → **0 warning/error**
- `npx vitest run` → **175/175 file test PASS**
- Belum: `npm run build`, browser manual, deploy. Produksi tetap 1.4.1.

## 7. Sisa kerja

- Keputusan owner: commit terpisah (perf v1.4.2 vs unslop restyle) sebelum build/deploy.
- Restyle unslop belum pernah direview visual; baseline detektor awal 857 temuan di 210/731 file — perubahan ini baru sebagian.
- Worktree OpenCode **jangan dihapus** sampai perubahan di-commit di repo utama.
