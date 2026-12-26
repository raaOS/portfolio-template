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
- Versi kode: `APP_VERSION` = **1.6.31** (`src/lib/constants.ts`). Judul teratas `CHANGELOG.md` harus sama.
- HEAD: `8c97c99` (docs). Fitur homepage single-page ada di `83d3de0`.
- Working tree: log audit 2026-12-25 belum di-commit; `next-env.d.ts` noise Next.js, jangan ikut commit kecuali memang bagian tugas.
- Produksi dicek 2026-12-25 setelah deploy: `/api/health` = **1.6.30**. Worker `52d2d50b-224c-41fc-bdb9-539ce3225387`. Homepage dan checkout 200.
- Homepage single-page: kilatan 5 kartu cold load diperbaiki; panel section dibuat penuh. Log: [`logs/bugfix_flash_kartu_dan_panel_penuh_2026_12_25.md`](logs/bugfix_flash_kartu_dan_panel_penuh_2026_12_25.md). Belum commit/deploy. Hero `stack` belum diuji ulang.
- CRUD Video Hero: pratinjau langsung + setting lorong. Log: [`logs/fitur_crud_video_hero_setting_lorong_2026_12_25.md`](logs/fitur_crud_video_hero_setting_lorong_2026_12_25.md). Panel sudah dicek visual. Belum commit/deploy.
- Kunci lorong menikung: pose tersimpan + slider. Log: [`logs/fitur_kunci_lorong_menikung_2026_12_25.md`](logs/fitur_kunci_lorong_menikung_2026_12_25.md). Pratinjau dicek. Belum commit/deploy. Homepage belum disimpan.
- Nilai slider lorong bisa diketik. Log: [`logs/fitur_nilai_slider_lorong_ketik_2026_12_25.md`](logs/fitur_nilai_slider_lorong_ketik_2026_12_25.md). Belum commit/deploy.
- Fix simpan setelah ketik nilai lorong. Log: [`logs/bugfix_simpan_nilai_ketik_lorong_2026_12_25.md`](logs/bugfix_simpan_nilai_ketik_lorong_2026_12_25.md). Belum commit/deploy.
- Tombol simpan berubah status. Log: [`logs/fitur_tombol_simpan_berubah_status_2026_12_25.md`](logs/fitur_tombol_simpan_berubah_status_2026_12_25.md). Video Hero + SaveActionBar + testimoni. Tes 1937 PASS. Belum commit/deploy.
- Workspace UI tenang: accordion order/kupon, kelompok menu, tooltip. Log: [`logs/ui_workspace_tenang_accordion_2026_12_25.md`](logs/ui_workspace_tenang_accordion_2026_12_25.md). Video Hero tidak diubah. Tampilan login-gated belum dicek visual. Belum commit/deploy.
- Order tes QRIS dibatalkan setelah `matched`. Log: [`logs/batal_order_tes_qris_setelah_matched_2026_12_26.md`](logs/batal_order_tes_qris_setelah_matched_2026_12_26.md). Deteksi produksi 1.6.30 lulus. Deploy 1.6.31 belum.
- Bilah pratinjau device di `/preview/os-desktop` tidak lagi tertutup dock macOS: z-index dinaikkan dan bilah dipindah ke atas saat fullscreen. Log: [`logs/bugfix_bilah_pratinjau_device_tertutup_dock_2026_12_25.md`](logs/bugfix_bilah_pratinjau_device_tertutup_dock_2026_12_25.md). Terverifikasi lokal. Belum commit/deploy.

## Tugas aktif

- Deteksi QRIS sudah `matched` pada order tes, lalu order dibatalkan. Pembeli sungguhan tidak wajib unggah bukti jika deteksi cocok. Deploy 1.6.31 hanya jika owner minta.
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

1. 2026-12-26 — Order tes QRIS dibatalkan setelah `matched`. Deteksi produksi lulus tanpa deploy 1.6.31. Log: [`logs/batal_order_tes_qris_setelah_matched_2026_12_26.md`](logs/batal_order_tes_qris_setelah_matched_2026_12_26.md)
2. 2026-12-26 — Uji order tes QRIS Rp1.781: HP `matched`, order menunggu verifikasi. Log: [`logs/uji_order_tes_qris_matched_2026_12_26.md`](logs/uji_order_tes_qris_matched_2026_12_26.md)
3. 2026-12-26 — Order tes QRIS owner-only: nominal kecil + kode unik, aktivasi diblokir, harga publik tetap. Log: [`logs/fitur_order_tes_qris_2026_12_26.md`](logs/fitur_order_tes_qris_2026_12_26.md)
4. 2026-12-26 — APK QRIS Detect 1.2.0: inset status bar, URL utuh, tes ditahan jika belum simpan, pesan error server. Dicek di HP. Log: [`logs/bugfix_apk_qris_detect_inset_url_tes_2026_12_26.md`](logs/bugfix_apk_qris_detect_inset_url_tes_2026_12_26.md)
5. 2026-12-25 — Bilah pratinjau device `/preview/os-desktop` tidak tertutup dock macOS; tes 3/3 PASS, cek browser lokal. Log: [`logs/bugfix_bilah_pratinjau_device_tertutup_dock_2026_12_25.md`](logs/bugfix_bilah_pratinjau_device_tertutup_dock_2026_12_25.md)
6. 2026-12-25 — Deploy 1.6.30. Webhook deteksi produksi lulus. Log: [`logs/deploy_1630_uji_qris_produksi_2026_12_25.md`](logs/deploy_1630_uji_qris_produksi_2026_12_25.md)
7. 2026-12-25 — Uji webhook QRIS lokal lulus. HP sudah izinkan notifikasi. Log: [`logs/uji_webhook_qris_detect_setelah_instal_hp_2026_12_25.md`](logs/uji_webhook_qris_detect_setelah_instal_hp_2026_12_25.md)
8. 2026-12-25 — Install APK QRIS Detect ditahan Play Protect/Android. Log: [`logs/blokir_instal_apk_qris_detect_2026_12_25.md`](logs/blokir_instal_apk_qris_detect_2026_12_25.md)

Cari kerja lebih lama: grep judul di `docs/tracker/logs/` atau buka `ARSIP_INDEX.md` hanya jika perlu.

## Aturan tulis index ini

- Ganti status, tugas aktif, dan daftar 8 terbaru. Jangan append entri ke-9.
- Status wajib jujur: selesai / tertunda / belum diverifikasi. Tulis angka tes hanya jika baru dijalankan.
- Path log relatif dari folder ini.
