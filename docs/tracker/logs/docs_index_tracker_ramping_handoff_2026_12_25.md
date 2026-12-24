# Index tracker ramping + handoff sesi (2026-12-25)

- **Status:** Dokumentasi selesai. Tidak ada perubahan kode runtime. Tidak deploy. Tidak commit.
- **Pemicu:** Owner memilih opsi 1 — tidak pasang Graphify; rapikan jalur sesi baru. `INDEX_TRACKER.md` sudah 315.934 byte sehingga gagal dibaca utuh di awal sesi.

## Masalah

Sesi baru diwajibkan membaca `INDEX_TRACKER.md`. File itu berisi 228 entri panjang, banyak yang basi. Contoh nyata: entri #228 masih bilang homepage single-page belum dikerjakan, padahal HEAD `83d3de0` sudah memuat implementasi itu. `CHANGELOG.md` 381.469 byte juga tidak boleh jadi bacaan awal.

## Keputusan

- Index hidup hanya status sekarang, tugas aktif, protokol hemat token, dan 8 pekerjaan terbaru.
- Riwayat lama dipindah ke `docs/tracker/ARSIP_INDEX.md`, tidak dihapus.
- `docs/tracker/HANDOFF.md` jadi titik lanjut jika token habis di tengah kerja.
- Log per tugas tetap di `docs/tracker/logs/`.
- `CHANGELOG.md` tetap utuh karena portal `PENGELOLA_KLIEN.bat` dan test `APP_VERSION` membacanya. Agen hanya menyentuh bagian atas saat rilis.

## File yang diubah

- `docs/tracker/INDEX_TRACKER.md` — ditulis ulang sebagai index pendek.
- `docs/tracker/ARSIP_INDEX.md` — salinan index lama + peringatan jangan dibaca di awal sesi.
- `docs/tracker/HANDOFF.md` — baru.
- `docs/tracker/logs/docs_index_tracker_ramping_handoff_2026_12_25.md` — log ini.
- `AGENTS.md` — §0 protokol baca/tulis hemat token; path index diperbaiki ke repo ini.
- `docs/agent-context/08_AGENT_GUARDRAILS.md` — butir tracker menunjuk index ramping + handoff.

## Verifikasi

- Ukuran diukur ulang setelah tulis; angka final dicatat di balasan sesi.
- Tidak menjalankan `tsc` / `eslint` / `vitest` / browser: tidak ada perubahan kode aplikasi.
