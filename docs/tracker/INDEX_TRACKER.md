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
- Versi kode: `APP_VERSION` = **1.6.34** (`src/lib/constants.ts`). Judul teratas `CHANGELOG.md` harus sama.
- HEAD: `8c97c99` (docs). Fitur homepage single-page ada di `83d3de0`.
- Working tree: log audit 2026-12-25 belum di-commit; `next-env.d.ts` noise Next.js, jangan ikut commit kecuali memang bagian tugas.
- Produksi dicek 2026-12-25 setelah deploy: `/api/health` = **1.6.30**. Worker `52d2d50b-224c-41fc-bdb9-539ce3225387`. Homepage dan checkout 200.
- Live Web spiral: lorong dan dinding tetap tampil di belakang jendela. Log: [`logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md`](logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam ke Live Web memakai crossfade 280 ms. Log: [`logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md`](logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar yang membesar mendarat di kotak demo Live Web, header muncul di atas. Log: [`logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md`](logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: animasi gambar dinding copot dan membesar tidak lagi tersendat. Log: [`logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md`](logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Live Web spiral: Info mulai tertutup dan tidak mengubah ukuran demo. Log: [`logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md`](logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar yang sudah membesar seukuran area demo 16:9 Live Web. Log: [`logs/fitur_gambar_copot_seukuran_demo_live_2026_12_27.md`](logs/fitur_gambar_copot_seukuran_demo_live_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar yang sudah membesar duduk di tengah layar. Log: [`logs/bugfix_gambar_copot_tengah_layar_2026_12_27.md`](logs/bugfix_gambar_copot_tengah_layar_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: hanya gambar dinding yang terbang; Live Web muncul setelah diam. Log: [`logs/fitur_copot_hanya_gambar_dinding_2026_12_27.md`](logs/fitur_copot_hanya_gambar_dinding_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Gambar dinding lorong copot miring, maju, membesar. Log: [`logs/fitur_copot_gambar_dinding_miring_live_web_2026_12_27.md`](logs/fitur_copot_gambar_dinding_miring_live_web_2026_12_27.md). Diganti opsi 1.
- Live Web lorong opsi A: setelah terbuka penuh, kanvas disembunyikan supaya tidak dobel. Log: [`logs/fitur_sembunyi_gambar_dinding_saat_live_web_2026_12_27.md`](logs/fitur_sembunyi_gambar_dinding_saat_live_web_2026_12_27.md). Belum commit/deploy.
- Kartu lorong 16:9. Log: [`logs/fitur_kartu_lorong_16_9_2026_12_27.md`](logs/fitur_kartu_lorong_16_9_2026_12_27.md). Belum commit/deploy.
- Homepage single-page: kilatan 5 kartu cold load diperbaiki; panel section dibuat penuh. Log: [`logs/bugfix_flash_kartu_dan_panel_penuh_2026_12_25.md`](logs/bugfix_flash_kartu_dan_panel_penuh_2026_12_25.md). Belum commit/deploy. Hero `stack` belum diuji ulang.
- CRUD Video Hero: pratinjau langsung + setting lorong. Log: [`logs/fitur_crud_video_hero_setting_lorong_2026_12_25.md`](logs/fitur_crud_video_hero_setting_lorong_2026_12_25.md). Panel sudah dicek visual. Belum commit/deploy.
- Kunci lorong menikung: pose tersimpan + slider. Log: [`logs/fitur_kunci_lorong_menikung_2026_12_25.md`](logs/fitur_kunci_lorong_menikung_2026_12_25.md). Pratinjau dicek. Belum commit/deploy. Homepage belum disimpan.
- Nilai slider lorong bisa diketik. Log: [`logs/fitur_nilai_slider_lorong_ketik_2026_12_25.md`](logs/fitur_nilai_slider_lorong_ketik_2026_12_25.md). Belum commit/deploy.

## Tugas aktif

- Struk per tahap 1.6.34 sudah lokal. Produksi masih 1.6.30 sampai owner minta deploy. Order tes `ORD-20261226-92AFAF` masih `waiting_verification`. Jangan aktifkan. Jangan batalkan kecuali owner minta.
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

1. 2026-12-27 — Live Web spiral: lorong dan dinding tetap tampil di belakang jendela. Log: [`logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md`](logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md)
2. 2026-12-27 — Copot lorong: gambar diam ke Live Web memakai crossfade 280 ms. Log: [`logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md`](logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md)
3. 2026-12-27 — Copot lorong: gambar yang membesar mendarat di kotak demo Live Web. Log: [`logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md`](logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md)
4. 2026-12-27 — Copot lorong: animasi gambar dinding copot dan membesar tidak lagi tersendat. Log: [`logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md`](logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md)
5. 2026-12-27 — Info Live Web mulai tertutup, buka-tutup halus, ukuran demo tetap. Log: [`logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md`](logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md)
6. 2026-12-27 — Gambar lorong yang membesar seukuran area demo 16:9 Live Web. Log: [`logs/fitur_gambar_copot_seukuran_demo_live_2026_12_27.md`](logs/fitur_gambar_copot_seukuran_demo_live_2026_12_27.md)
7. 2026-12-27 — Gambar lorong yang sudah membesar duduk di tengah layar. Log: [`logs/bugfix_gambar_copot_tengah_layar_2026_12_27.md`](logs/bugfix_gambar_copot_tengah_layar_2026_12_27.md)
8. 2026-12-27 — Copot lorong: hanya gambar dinding yang terbang; Live Web muncul setelah diam. Log: [`logs/fitur_copot_hanya_gambar_dinding_2026_12_27.md`](logs/fitur_copot_hanya_gambar_dinding_2026_12_27.md)

Cari kerja lebih lama: grep judul di `docs/tracker/logs/` atau buka `ARSIP_INDEX.md` hanya jika perlu.

## Aturan tulis index ini

- Ganti status, tugas aktif, dan daftar 8 terbaru. Jangan append entri ke-9.
- Status wajib jujur: selesai / tertunda / belum diverifikasi. Tulis angka tes hanya jika baru dijalankan.
- Path log relatif dari folder ini.
