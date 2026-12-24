# AGENTS.md versi sedang (2026-12-25)

- **Status:** Dokumentasi selesai. Tidak ada perubahan kode aplikasi. Tidak deploy. Tidak commit.
- **Pemicu:** Owner minta `AGENTS.md` powerful tanpa di-skip. Versi 6 KB terlalu bolong; versi 62 KB terlalu panjang.

## Keputusan

`AGENTS.md` ditulis ulang sebagai versi sedang: pagar fail-closed uang/data/deploy masuk file yang selalu dibaca. Cerita operasional tetap di `AGENTS_LENGKAP.md`.

Pagar yang dikembalikan: deferred R2 (`R2_PENDING`, `JSON.stringify`, tulis D1 dulu), `PARTIAL_OWNERSHIP_WRITTEN`, kupon vs bundel, token checkout sekali tampil, kolom D1 bersama, CSRF middleware, `positionSync.ts` jangan di-rename, orphan R2 dry-run, workerd/`TEMP`, izin owner sebelum ubah logika lama.

Aturan template memakai sumber lebih baru `docs/operations/template-purchase-flow.md`: klien boleh ganti ke template yang sudah dibeli.

## File yang diubah

- `AGENTS.md`
- `docs/agent-context/AGENTS_LENGKAP.md` (catatan kepala)
- `docs/tracker/INDEX_TRACKER.md`
- `docs/tracker/HANDOFF.md`
- log ini

## Verifikasi

- Ukuran `AGENTS.md` diukur setelah tulis.
- Path dicek: `/workspace/login`, `/workspace/system/orders`, `src/app/workspace/desktop/registry.ts`, `src/middleware/csrf.ts`, dynamic import `positionSync`.
- Tidak menjalankan tes/lint/browser: tidak ada perubahan kode aplikasi.
