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
- Versi kode: `APP_VERSION` = **1.6.47** (`src/lib/constants.ts`). Judul teratas `CHANGELOG.md` harus sama. APK QRIS Detect di HP: **1.8.1**.
- HEAD: `4dcd544` (tracker uji live Opsi A). Working tree berisi selaras dokumen + tiket aktivasi Opsi A, belum commit/deploy.
- Cabang spiral-wall: tombol kartu dinding 16:9 per instance (kiri+kanan), label/aria dinamis; logika 1.6.40 tetap. Belum deploy 1.6.41. Log: [`logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md`](logs/merge_cabang_spiral_dinding_16x9_2026_12_30.md).
- Working tree: `next-env.d.ts` noise Next.js, jangan ikut commit kecuali memang bagian tugas.
- Produksi dicek 2026-12-31 setelah deploy: `/api/health` = **1.6.47**. Homepage 200, checkout 200. Mode cuti nonaktif. Widget Turnstile produksi masih perlu dicek owner. Log: [`logs/deploy_situs_1_6_47_2026_12_31.md`](logs/deploy_situs_1_6_47_2026_12_31.md).
- Video dinding spiral + klik Live Web: 3 rekaman berputar di desktop; klik ikon di dalam OS Desktop tetap di OS Desktop. Log: [`logs/fitur_video_dinding_spiral_dan_klik_live_web_2026_12_28.md`](logs/fitur_video_dinding_spiral_dan_klik_live_web_2026_12_28.md). Desktop + HP dicek. Sudah commit dan deploy.
- Recheck copot lorong: jendela sudah tampil setelah mendarat, tetapi Spatial Gallery masih bisa hitam karena siap dihitung di `onLoad`. Log: [`logs/analisis_recheck_copot_lorong_live_web_2026_12_28.md`](logs/analisis_recheck_copot_lorong_live_web_2026_12_28.md). Kode tidak diubah. Belum commit/deploy.
- Copot lorong: setelah gambar mendarat, jendela Live Web langsung tampil; iframe crossfade setelah siap. Log: [`logs/bugfix_jendela_live_web_langsung_setelah_mendarat_2026_12_28.md`](logs/bugfix_jendela_live_web_langsung_setelah_mendarat_2026_12_28.md). Desktop + HP dicek. Belum commit/deploy.
- Live Web spiral: lorong dan dinding tetap tampil di belakang jendela. Log: [`logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md`](logs/bugfix_lorong_tetap_tampil_saat_live_web_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar diam ke Live Web memakai crossfade 280 ms. Log: [`logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md`](logs/fitur_crossfade_gambar_diam_ke_live_web_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: gambar yang membesar mendarat di kotak demo Live Web, header muncul di atas. Log: [`logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md`](logs/fitur_gambar_copot_mendarat_kotak_demo_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Copot lorong: animasi gambar dinding copot dan membesar tidak lagi tersendat. Log: [`logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md`](logs/bugfix_copot_lorong_animasi_berat_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.
- Live Web spiral: Info mulai tertutup dan tidak mengubah ukuran demo. Log: [`logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md`](logs/fitur_info_live_web_tidak_ubah_ukuran_2026_12_27.md). Desktop + HP dicek. Belum commit/deploy.

## Tugas aktif

- Produksi sudah 1.6.47. Order tes `ORD-20261226-92AFAF` terlihat di filter Dibatalkan pada QRIS Detect. Jangan aktifkan. Jangan batalkan kecuali owner minta. Selaras dokumen/tiket Opsi A belum commit/deploy.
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

1. 2027-01-02 — Selaras alur Opsi A: tiket aktivasi kirim kartu Telegram Langkah 1 (bukan portal), SOP/panduan/AGENTS diperbarui, panduan HP lama ditulis ulang. Tes 102/102, tsc 0, eslint 0. Peta Bisnis + panel Order dicek lokal setelah login. Belum commit/deploy. Log: [`logs/docs_selaras_alur_deploy_opsi_a_2027_01_02.md`](logs/docs_selaras_alur_deploy_opsi_a_2027_01_02.md)
2. 2027-01-02 — Uji live Opsi A sukses: form PIN + 5 izin akun gladi + GitHub Actions #1 Success 3m 43s + callback online + serah terima sekali baca. Situs uji `uji-bot-deploy.anaak-setaan.workers.dev` 200 / 1.6.47. Gladi `makeitbatter.my.id` tetap 200. PIN owner baru dipasang ke Worker. Order uji ditandai `is_test=1`. Log: [`logs/uji_live_opsi_a_uji_bot_deploy_2027_01_02.md`](logs/uji_live_opsi_a_uji_bot_deploy_2027_01_02.md)
3. 2027-01-01 — Go-live Opsi A (Tahap 1–3) selesai: 4 secret baru ditulis ke Worker produksi, commit `6c0fe32` di-push ke `origin/main`, `npm run deploy` sukses (`makeitbetter.my.id`, Version `3957bb6e`). 5 endpoint produksi diverifikasi live (`/api/health` 200, `/deploy-klien` 200, `/deploy-klien/serah-terima` 200, `/api/owner/client-deploy/submit` 410, `/callback` 401). Log: [`logs/tahap3_telegram_deploy_flow_2027_01_01.md`](logs/tahap3_telegram_deploy_flow_2027_01_01.md)
4. 2027-01-01 — Tahap 2 Opsi A selesai & terverifikasi: tabel `client_deploy_jobs`, layanan pre-flight 5 izin (terima R2 10042) + pagar akun owner/duplikat + trigger GitHub Actions + callback progress + 3 API owner-only + 2 halaman UI (`/deploy-klien` & `/deploy-klien/serah-terima`). `tsc` 0 error, ESLint 0 error, 111/111 tes lulus. Belum commit/deploy. Log: [`logs/tahap2_form_pin_preflight_callback_serah_terima_2027_01_01.md`](logs/tahap2_form_pin_preflight_callback_serah_terima_2027_01_01.md)
5. 2027-01-01 — Tahap 1 Opsi A selesai & terverifikasi: modul Brankas AES-256-GCM R2 (`clientVault.ts`), isolasi env `OWNER_CLOUDFLARE_*`, blanking rahasia CI di `client-deploy.ts`, pagar anti-akun-owner + hydrate/persist Brankas di `cloud-manager.ts`, upgrade `pengelola-klien.yml` (Node 24, concurrency, tanpa artifact). `tsc` 0 error, ESLint 0 error, 95/95 tes lulus. Belum commit/deploy. Log: [`logs/tahap1_brankas_r2_github_actions_2027_01_01.md`](logs/tahap1_brankas_r2_github_actions_2027_01_01.md)
6. 2027-01-01 — Audit penuh kode Opsi A (GitHub Actions + Vault R2 + Telegram): cek usang YAML (Node 20→24, concurrency, Resend), tabrakan env `CLOUDFLARE_ACCOUNT_ID`, proxy R2 allowlist aman, 8 pagar human error fatal, rencana 3 tahap. Kode tidak diubah. Log: [`logs/audit_penuh_opsi_a_github_actions_vault_2027_01_01.md`](logs/audit_penuh_opsi_a_github_actions_vault_2027_01_01.md)
7. 2027-01-01 — Audit alur Telegram + GitHub Actions: 3 cacat fatal (arsip `config.env` hilang, limit 100 GitHub secrets + nama `-`, password/wizard di URL `wa.me`), state bot 1 slot, UX form disatukan. Kode tidak diubah. Log: [`logs/audit_alur_telegram_github_actions_deploy_2027_01_01.md`](logs/audit_alur_telegram_github_actions_deploy_2027_01_01.md)
8. 2027-01-01 — Diskusi detail alur Telegram onboarding: bayangan owner hampir pas; tautan token harus setelah akun Cloudflare jadi; aktivasi tetap dua langkah + cek mutasi. Kode tidak diubah. Log: [`logs/diskusi_alur_telegram_onboarding_langkah_2027_01_01.md`](logs/diskusi_alur_telegram_onboarding_langkah_2027_01_01.md)

Cari kerja lebih lama: grep judul di `docs/tracker/logs/` atau buka `ARSIP_INDEX.md` hanya jika perlu.

## Aturan tulis index ini

- Ganti status, tugas aktif, dan daftar 8 terbaru. Jangan append entri ke-9.
- Status wajib jujur: selesai / tertunda / belum diverifikasi. Tulis angka tes hanya jika baru dijalankan.
- Path log relatif dari folder ini.
