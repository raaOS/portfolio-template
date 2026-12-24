# AGENTS.md ramping + cabut kunci refactor (2026-12-25)

- **Status:** Dokumentasi selesai. Kode aplikasi tidak diubah. Tidak deploy. Tidak commit.
- **Pemicu:** Owner setuju `AGENTS.md` ~62 KB harus dirampingkan agar aturan bisa dibaca utuh. Owner juga minta tabel file haram-refactor dicabut.

## Keputusan

- `AGENTS.md` ditulis ulang jadi aturan hidup pendek.
- Teks lama disalin ke `docs/agent-context/AGENTS_LENGKAP.md` untuk dibaca hanya saat tugas onboarding/deploy/skema/R2.
- Daftar Protected Cores dicabut. File OS/canvas boleh dirapikan jika tugas membutuhkannya, tanpa ubah perilaku tanpa izin, dengan tes.
- Refactor kode file inti **tidak** dikerjakan di sesi ini. Itu tugas terpisah, berisiko regresi, dan owner mengizinkan skip untuk demo template lain / duplikasi efek.

## File yang diubah

- `AGENTS.md`
- `docs/agent-context/AGENTS_LENGKAP.md` (baru, arsip)
- `docs/agent-context/01_CURRENT_REPO_CONTEXT.md`
- `docs/agent-context/08_AGENT_GUARDRAILS.md`
- `docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md`
- `.cursorrules`
- `docs/tracker/INDEX_TRACKER.md`
- `docs/tracker/HANDOFF.md`
- log ini

## Verifikasi

- Ukuran diukur setelah tulis.
- Login `/workspace/login` dicek ada (`src/app/workspace/login/page.tsx`); `/admin/*` redirect di `src/middleware.ts`.
- Tidak menjalankan tes/lint/browser: tidak ada perubahan kode aplikasi.
