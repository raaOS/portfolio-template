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
- Versi kode: `APP_VERSION` = **1.6.41** (`src/lib/constants.ts`). Judul teratas `CHANGELOG.md` harus sama.
- HEAD: `72c034f` (docs rilis 1.6.40) + merge cabang `cursor/spiral-wall-demos-16x9-c6e3` (2026-12-30, konflik selesai). Empat commit lokal belum di-push.
- Cabang spiral-wall: tombol kartu dinding 16:9 per instance (kiri+kanan), label/aria dinamis; logika 1.6.40 tetap. Belum deploy 1.6.41. Log: [`logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md`](logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md).
- Working tree: `next-env.d.ts` noise Next.js, jangan ikut commit kecuali memang bagian tugas.
- Produksi dicek 2026-12-29 setelah deploy: `/api/health` = **1.6.40**. Worker `063c1f63-472a-4314-95cc-d184ed1ac002`. Homepage spiral dan checkout 200. Log: [`logs/deploy_1640_commit_dan_produksi_2026_12_29.md`](logs/deploy_1640_commit_dan_produksi_2026_12_29.md).
- Video dinding spiral + klik Live Web: 3 rekaman berputar di desktop; klik ikon di dalam OS Desktop tetap di OS Desktop. Log: [`logs/fitur_video_dinding_spiral_dan_klik_live_web_2026_12_28.md`](logs/fitur_video_dinding_spiral_dan_klik_live_web_2026_12_28.md). Desktop + HP dicek. Sudah commit dan deploy.
- Recheck copot lorong: jendela sudah tampil setelah mendarat, tetapi Spatial Gallery masih bisa hitam karena siap dihitung di `onLoad`. Log: [`logs/analisis_recheck_copot_lorong_live_web_2026_12_28.md`](logs/analisis_recheck_copot_lorong_live_web_2026_12_28.md). Kode tidak diubah. Belum commit/deploy.
- Copot lorong: setelah gambar mendarat, jendela Live Web langsung tampil; iframe crossfade setelah siap. Log: [`logs/bugfix_jendela_live_web_langsung_setelah_mendarat_2026_12_28.md`](logs/bugfix_jendela_live_web_langsung_setelah_mendarat_2026_12_28.md). Desktop + HP dicek. Belum commit/deploy.
- Live Web spiral: lorong dan dinding tetap tampil di belakang jendela. Log: [`logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md`](logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam ke Live Web memakai crossfade 280 ms. Log: [`logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md`](logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar yang membesar mendarat di kotak demo Live Web, header muncul di atas. Log: [`logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md`](logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: animasi gambar dinding copot dan membesar tidak lagi tersendat. Log: [`logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md`](logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Live Web spiral: Info mulai tertutup dan tidak mengubah ukuran demo. Log: [`logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md`](logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.

## Tugas aktif

- Produksi sudah 1.6.40. Order tes `ORD-20261226-92AFAF` masih `waiting_verification`. Jangan aktifkan. Jangan batalkan kecuali owner minta. Commit lokal belum di-push.
- Deteksi QRIS sudah `matched` pada order tes, lalu order dibatalkan. Pembeli sungguhan tidak wajib unggah bukti jika deteksi cocok.
- UI Workspace tenang sudah dipasang lokal. Belum commit/deploy. Cek visual panel setelah login masih tertunda.
- Utang dokumentasi (bukan blocker kode): selaraskan tracker/changelog/versi untuk homepage single-page **hanya jika** owner minta rilis atau pencatatan.
- Produksi 1.6.30 sudah live. Order tes Rp1.781 `matched` lalu dibatalkan. Commit git belum.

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

1. 2026-12-30 — Merge cabang `cursor/spiral-wall-demos-16x9-c6e3`: kartu dinding 16:9 + tombol per instance kiri/kanan; konflik 7 file selesai, logika 1.6.40 tetap. Log: [`logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md`](logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md)
2. 2026-12-29 — Analisis founder-skill: paket utuh tidak cocok untuk bisnis template yang sudah live. Log: [`logs/analisis_founder_skill_untuk_bisnis_template_2026_12_29.md`](logs/analisis_founder_skill_untuk_bisnis_template_2026_12_29.md)
3. 2026-12-28 — Analisis video di dinding spiral: belum dipasang, risiko HP. Log: [`logs/analisis_video_dinding_spiral_2026_12_28.md`](logs/analisis_video_dinding_spiral_2026_12_28.md)
4. 2026-12-28 — Spiral Museum Ramp: dinding halaman utama dirapatkan agar sama dengan pratinjau. Log: [`logs/bugfix_jarak_dinding_spiral_homepage_2026_12_28.md`](logs/bugfix_jarak_dinding_spiral_homepage_2026_12_28.md)
5. 2026-12-28 — Tahan Warp Speed jadi garis ke titik lenyap, seperti variasi 4. Log: [`logs/bugfix_streak_warp_tunnel_tahan_2026_12_28.md`](logs/bugfix_streak_warp_tunnel_tahan_2026_12_28.md)
6. 2026-12-28 — Setting Warp Speed Picture Tunnel di Video Hero, slider mengubah pratinjau. Log: [`logs/fitur_setting_warp_tunnel_video_hero_2026_12_28.md`](logs/fitur_setting_warp_tunnel_video_hero_2026_12_28.md)
7. 2026-12-28 — Hero variasi 4 Warp Speed Picture Tunnel jadi pilihan Video Hero, gambar 5 demo template. Log: [`logs/fitur_hero_warp_tunnel_variasi_4_2026_12_28.md`](logs/fitur_hero_warp_tunnel_variasi_4_2026_12_28.md)
8. 2026-12-28 — Recheck copot lorong: belum paling baik; Spatial Gallery bisa hitam setelah `onLoad`. Log: [`logs/analisis_recheck_copot_lorong_live_web_2026_12_28.md`](logs/analisis_recheck_copot_lorong_live_web_2026_12_28.md)

Cari kerja lebih lama: grep judul di `docs/tracker/logs/` atau buka `ARSIP_INDEX.md` hanya jika perlu.

## Aturan tulis index ini

- Ganti status, tugas aktif, dan daftar 8 terbaru. Jangan append entri ke-9.
- Status wajib jujur: selesai / tertunda / belum diverifikasi. Tulis angka tes hanya jika baru dijalankan.
- Path log relatif dari folder ini.
