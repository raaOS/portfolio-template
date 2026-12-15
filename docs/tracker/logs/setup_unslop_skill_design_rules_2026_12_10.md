# Setup Skill `unslop-anything` + Aturan Desain Anti-Slop (iOS/macOS)

- **Tanggal:** 2026-12-10
- **Status:** 🟢 Selesai — tooling mesin + dokumentasi repo. **Tanpa dependency baru, tanpa perubahan kode aplikasi, tanpa bump versi/deploy.**
- **Pemicu:** permintaan owner agar AI berikutnya tidak menghasilkan UI/UX bergaya "AI slop"; arah desain yang disukai = iOS native / macOS.

## Yang dikerjakan

1. **Instalasi skill** (mesin ini, bukan repo):
   ```bash
   npx unslop-anything --agent opencode
   ```
   Hasil: `unslop-anything` v3.5.0 (MIT) di `C:\Users\USER\.agents\skills\unslop-anything`,
   terbaca OpenCode sebagai `/unslop-anything`. Tidak ada entri baru di `package.json`.
2. **Konteks brand repo** — `.unslop-anything/chart.md` (dibaca semua perintah skill):
   stack, top task, brand (token `globals.css`, font `fonts.ts`), `Style: ios-native`,
   daftar **Accepted** (blur/gelas macOS, tracked-caps label admin) dan **Off limits**
   (shell OS, 4 zona admin, teks brand/harga).
3. **Aturan desain untuk AI** — `docs/agent-context/11_UI_UX_DESIGN_RULES.md`:
   preferensi owner, daftar pola terlarang/wajib, zona yang dikecualikan, cara pakai skill,
   kebijakan triase (hit ≠ temuan), baseline angka, dan checklist review sebelum merge.
4. **Pointer wajib** di `AGENTS.md` §0 (mandatory read untuk pekerjaan UI/UX) dan §5
   (subseksi "Arah Desain Wajib (Anti-Slop) — iOS/macOS").
5. **Deteksi baseline** dijalankan setelah instalasi (lihat di bawah).

## Hasil deteksi baseline (`npx unslop-anything detect src/`)

- **857 temuan di 210 dari 731 file** — 182 *noticeable*, 675 *minor*; exit code `2` (normal, ada temuan).
- Rule terbanyak: `tracked-caps-label` 229, `transition-all` 93, `clickable-div` 67,
  `sparkle-icon` 57, `status-dot` 56, `placeholder-label` 54, `hover-scale` 46,
  `emoji-icon` 42, `focus-removed` 40, `icon-tile` 39, `reduced-motion` 39, `decorative-pulse` 30.
- **Tidak ada perbaikan kode yang dilakukan** pada sesi ini. Angka di atas = titik awal,
  bukan target nol. Temuan visual yang cocok dengan `chart.md` (Accepted) tidak perlu diubah.
- Prioritas bila owner meminta perbaikan: `clickable-div`, `focus-removed`,
  `placeholder-label`, `img-no-alt`, `oops-error` (aksesibilitas + kejujuran state),
  baru kemudian `icon-tile`/`hover-scale`/`sparkle-icon`.

## File yang dibuat / diubah

| File | Aksi |
|---|---|
| `~/.agents/skills/unslop-anything/**` | dibuat (instalasi skill, di luar repo) |
| `.unslop-anything/chart.md` | dibuat |
| `docs/agent-context/11_UI_UX_DESIGN_RULES.md` | dibuat |
| `AGENTS.md` | diubah (§0 mandatory read + §5 subseksi desain) |
| `docs/tracker/INDEX_TRACKER.md` | diubah (entri log ini) |
| `docs/tracker/logs/setup_unslop_skill_design_rules_2026_12_10.md` | dibuat |

## Catatan

- **CHANGELOG tidak diubah dengan sengaja**: ini tooling/dokumentasi internal, bukan fitur
  atau bugfix template. Catatan CHANGELOG dibaca portal owner dan dirangkum jadi pesan
  WhatsApp ke klien, jadi tidak relevan untuk klien.
- Skill hanya berjalan saat diminta (atau lewat `hook` khusus Claude Code). OpenCode
  memuatnya sebagai skill biasa; tidak ada proses latar belakang.
- Detector ini statis: tidak melihat aplikasi berjalan. Klaim soal lag, keyboard menutupi
  input, atau tombol bergeser wajib ditulis "tidak diverifikasi", bukan bug.
- `record` / `record --check` berguna sebelum & sesudah redesign besar untuk memastikan
  tidak ada link/field/handler yang hilang.
