# INDEX TRACKER — baca ini dulu, lalu berhenti

File ini adalah **satu-satunya** dokumen status yang wajib dibaca di awal sesi.
Target ukuran: di bawah 12 KB. Kalau membengkak, pangkas; jangan menambah riwayat ke sini.

Riwayat lengkap 228 entri lama ada di [`ARSIP_INDEX.md`](ARSIP_INDEX.md) — **jangan dibaca** kecuali owner minta sejarah.
Lanjut kerja yang terputus: [`HANDOFF.md`](HANDOFF.md).

## Protokol hemat token (wajib)

1. Baca file ini. Kalau `HANDOFF.md` berstatus `jalan` atau `tertunda`, baca handoff itu. Lalu `SOUL.md`.
2. Baca dokumen konteks **hanya** sesuai jenis tugas (tabel di bawah). Jangan baca semua `docs/agent-context/`.
3. Baca `AGENTS.md` versi sedang sampai habis. Jangan baca: `ARSIP_INDEX.md`, seluruh `CHANGELOG.md`, semua log di `logs/`, atau seluruh `src/`. `AGENTS_LENGKAP.md` hanya jika tugas onboarding/deploy klien/R2.
4. Cari kode dengan grep/nama file. Baca hanya file yang disentuh tugas ini.
5. `CHANGELOG.md` hanya disentuh saat rilis template: baca ~40 baris teratas, tulis entri baru di atas. Portal dan `APP_VERSION` bergantung pada judul teratas.
6. Akhir kerja: tulis **satu** log di `logs/`, geser daftar 8 terbaru di file ini, perbarui `HANDOFF.md`. Jangan menambah paragraf panjang ke index ini.

Kalau token hampir habis di tengah kerja: isi `HANDOFF.md` dulu (status `tertunda`, langkah berikutnya, file, yang sudah terverifikasi). Sesi berikutnya lanjut dari situ, tanpa diagnosis ulang.

## Status sekarang

- Produk: managed service, 1 klien = 1 akun Cloudflare = 1 D1 + 1 R2 + 1 Worker.
- Versi kode: `APP_VERSION` = **1.6.28** (`src/lib/constants.ts`). Judul teratas `CHANGELOG.md` harus sama.
- HEAD lokal saat index ini ditulis: `83d3de0` — homepage single-page (pil bawah 4 section + CTA, panel sheet, hero Stack/Spiral scroll-driven). Commit ini **lebih baru** dari catatan tracker lama.
- Working tree: dokumentasi tracker sesi 2026-12-25 belum di-commit; `next-env.d.ts` juga berubah (noise Next.js, jangan ikut commit kecuali memang bagian tugas).
- Branch `main` saat itu ahead 4 dari `origin/main`. Jangan push kecuali owner minta.
- Produksi: sesi perapian index **tidak** memanggil `/api/health`. Catatan tracker lama: deploy terakhir yang tercatat = v1.6.27 (2026-12-24). Jangan klaim versi produksi tanpa cek ulang.
- Homepage single-page: kode ada di `src/components/landing/LandingPage.tsx`. Entri arsip #228 masih bilang “belum dikerjakan” — **itu basi**. Belum ada log implementasi terpisah, dan `CHANGELOG.md` / `APP_VERSION` belum mencatat rilis baru untuk pekerjaan itu. Jangan anggap sudah diverifikasi ulang di sesi ini.

## Tugas aktif

- Hero spiral 1.6.28 (kartu dinding 16:9, klik kanan, kupas ke pusat, tutup kembali ke dinding) sudah di kode; belum deploy.
- Utang dokumentasi (bukan blocker kode): selaraskan tracker/changelog/versi untuk homepage single-page **hanya jika** owner minta rilis atau pencatatan.

## Domain — jangan disentuh tanpa baca `10_DOMAIN_INVENTORY.md`

- `makeitbetter.my.id` = produksi owner. Jangan diubah.
- `makeitbatter.my.id` = domain uji. Jangan dipindah, digabung, atau dihapus.

## Baca konteks hanya jika tugas menyentuh ini

| Jenis tugas | Baca |
|---|---|
| Ide, arsitektur, “pikirkan dulu” | `SOUL.md` |
| UI / copy / redesign | `docs/agent-context/11_UI_UX_DESIGN_RULES.md` + `.unslop-anything/chart.md` |
| Tulis/ubah logika, bug, audit | `docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md` |
| Env, AI, contact, data pribadi | `docs/agent-context/09_PRODUCT_BOUNDARY_CONTEXT.md` + `docs/product-boundary/env-inventory.md` |
| Domain / DNS / deploy klien | `docs/agent-context/10_DOMAIN_INVENTORY.md` |
| Aturan produk terkunci | `AGENTS.md` (versi sedang) |
| Onboarding / deploy klien / deferred R2 langkah demi langkah | `docs/agent-context/AGENTS_LENGKAP.md` + dokumen operasi terkait |
| Beli / pindah template | `docs/operations/template-purchase-flow.md` (wajib) |

## 8 pekerjaan terbaru

Satu baris per item. Detail ada di log, bukan di sini.

1. 2026-12-25 — v1.6.28 hero spiral: kartu 16:9, klik kanan, kupas ke pusat layar, tutup kembali ke dinding. Belum deploy. Log: [`logs/bugfix_hero_spiral_dinding_16x9_klik_kanan_2026_12_25.md`](logs/bugfix_hero_spiral_dinding_16x9_klik_kanan_2026_12_25.md)
2. 2026-12-25 — `AGENTS.md` versi sedang: pagar fail-closed dikembalikan, tetap muat dibaca utuh. Log: [`logs/docs_agents_versi_sedang_2026_12_25.md`](logs/docs_agents_versi_sedang_2026_12_25.md)
3. 2026-12-25 — `AGENTS.md` dirampingkan; kunci refactor file inti dicabut. Log: [`logs/docs_agents_ramping_cabut_kunci_refactor_2026_12_25.md`](logs/docs_agents_ramping_cabut_kunci_refactor_2026_12_25.md)
4. 2026-12-25 — Index tracker dirampingkan + `HANDOFF.md`. Log: [`logs/docs_index_tracker_ramping_handoff_2026_12_25.md`](logs/docs_index_tracker_ramping_handoff_2026_12_25.md)
5. 2026-12-24 — Homepage single-page masuk kode (`83d3de0`). Tracker lama #228 basi. Log keputusan awal: [`logs/dokumentasi_soul_gaya_berpikir_dan_keputusan_single_page_2026_12_24.md`](logs/dokumentasi_soul_gaya_berpikir_dan_keputusan_single_page_2026_12_24.md)
6. 2026-12-24 — v1.6.27 fix CSRF cache basi. Log: [`logs/bugfix_csrf_cache_basi_hero_style_2026_12_24.md`](logs/bugfix_csrf_cache_basi_hero_style_2026_12_24.md)
7. 2026-12-24 — v1.6.26 hapus CTA Pesan header. Log: [`logs/fitur_bersihkan_header_hero_2026_12_24.md`](logs/fitur_bersihkan_header_hero_2026_12_24.md)
8. 2026-12-23 — v1.6.25 hero spiral. Log: [`logs/fitur_hero_spiral_dan_gaya_hero_2026_12_23.md`](logs/fitur_hero_spiral_dan_gaya_hero_2026_12_23.md)

Cari kerja lebih lama: grep judul di `docs/tracker/logs/` atau buka `ARSIP_INDEX.md` hanya jika perlu.

## Aturan tulis index ini

- Ganti status, tugas aktif, dan daftar 8 terbaru. Jangan append entri ke-9.
- Status wajib jujur: selesai / tertunda / belum diverifikasi. Tulis angka tes hanya jika baru dijalankan.
- Path log relatif dari folder ini.
