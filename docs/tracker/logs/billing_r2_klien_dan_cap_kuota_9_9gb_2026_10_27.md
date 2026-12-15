# Tracker Log: Billing R2 Shift ke Klien + Kuota Media Cap 9,9 GB + Monitor Lintas Akun (2026-10-27)

**Status:** 🟢 Completed
**Mulai:** 2026-10-27
**Selesai:** 2026-10-27

## 🎯 Tujuan (Objective)

Menjawab kekhawatiran owner: 1 klien = 1 akun Cloudflare, R2 wajib punya payment method — kalau dipakai kartu kredit owner sendiri, 10 klien = 10 akun tersangkut di 1 kartu (risiko ban/fraud-deteksi, tagihan jalan terus setelah churn, tidak bisa dilacak akun mana yang over). Keputusan owner setelah konsultasi: **billing R2 wajib milik klien**, kuota media dikunci di bawah free tier (9,9 GB), dan dibuat monitor pemakaian lintas akun.

## 📋 Task List
- [x] Konsultasi & keputusan: kartu klien sendiri + penjelasan free tier R2 (10 GB-month, egress $0, payment method: kartu/PayPal/Apple Pay/Google Pay/UnionPay, verifikasi ~$5) — disetujui owner.
- [x] Kuota media default & cap = 10137 MB (9,9 GB) di `siteQuota.ts`.
- [x] Guard API `admin/sites` menolak kuota di atas cap.
- [x] `checkR2Subscription()` di `client-deploy.ts` + `/api/verify` memuat status R2 + fail-fast di STEP 1 provisioning.
- [x] UI portal: kotak panduan "Langkah 0" + tombol "Cek Status R2 Klien".
- [x] Monitor script `monitor-client-usage.ts` + alias `npm run cf:monitor-clients`.
- [x] Dokumen + CHANGELOG + INDEX.

## 📂 File yang Dimodifikasi (Modified Files)

- `src/lib/product/siteQuota.ts` — konstanta `MAX_STORAGE_MB = 10137` (+`DEFAULT_STORAGE_MB`, `clampStorageMb`), default `STORAGE_MB` fallback 5000 → 10137, `getEffectiveSiteQuota` di-cap.
- `src/lib/product/siteQuota.test.ts` (BARU) — 4 test lock kuota (cap < 10 GiB, default = cap, env di atas cap dipotong, override > cap dipotong / di bawah default → default).
- `src/app/api/admin/sites/route.ts` — zod `storageMb` `.max(MAX_STORAGE_MB)` dengan pesan jujur (400), import `MAX_STORAGE_MB`.
- `src/app/api/admin/sites/route.test.ts` — 3 assertion default 5000 → 10137 + test baru "menolak kuota di atas cap".
- `src/lib/constants.ts` — `APP_VERSION` `1.3.74` → `1.3.75`.
- `scripts/onboarding/client-deploy.ts` — export `checkR2Subscription()` (GET `/r2/buckets`, deteksi error 10042 R2 belum aktif, pesan panduan berbahasa Indonesia, dilarang kartu owner).
- `scripts/onboarding/server.ts` — `/api/verify` kini mengembalikan `r2Activated`/`r2Message`; `provisionClient()` STEP 1 fail-fast + progress "Memverifikasi langganan R2...".
- `scripts/onboarding/public/index.html` — kotak panduan kuning "Langkah 0 — Aktifkan R2 di akun klien dulu" di form provisioning + tombol/handler "Cek Status R2 Klien" (hasil inline: hijau/merah/kuning).
- `scripts/cloudflare/monitor-client-usage.ts` (BARU) — monitor lintas akun (lihat bawah).
- `package.json` — script `cf:monitor-clients`.
- `.dev.vars.example` — `STORAGE_MB="10137"` + komentar cap.
- `docs/product-boundary/env-inventory.md`, `docs/operations/support-playbook.md` — default & cap kuota 9,9 GB.
- `scripts/monitoring/synthetic-production-check.js` — fallback default storage 5000 → 10137.
- `CHANGELOG.md` — entri `[1.3.75]`.
- `docs/tracker/INDEX_TRACKER.md` — entri 177.

### Detail monitor `scripts/cloudflare/monitor-client-usage.ts`

- Iterasi `arsip-klien/*/config.env` (re-use `parseEnv` dari portal), butuh `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`.
- Cek langganan R2 tiap akun (GET `/r2/buckets?per_page=1`; 10042 = belum Enable).
- Storage aktual via **Cloudflare GraphQL Analytics** `r2StorageAdaptiveGroups` (sumber yang dipakai invoice) — puncak `sum.storageBytes` per bucket dalam jendela waktu (`--days 1..7`, default 1; metric delay ~24 jam).
- Klasifikasi terhadap cap 10137 MB: OK / PERHATIAN (>70%) / WASPADA (>90%) / BAHAYA (>cap) + `DATA_TIDAK_TERBACA` (token belum punya izin **Account Analytics: Read** — dilaporkan jujur, tidak menebak).
- Output tabel per akun, opsi `--json`, `--path`; exit code 1 bila ada akun BAHAYA.

## 🐛 Bug & Perbaikan (Bug Tracker)

- **Provisioning bisa jalan setengah jalan padahal R2 belum aktif** — D1 dulu dibuat (STEP 2), baru gagal di STEP 3 (bucket) dengan pesan `ensureR2Bucket` 10042. **Perbaikan:** fail-fast STEP 1 sebelum resource apa pun dibuat.
- **Trial 5000 MB default tidak lagi sinkron dengan keputusan billing** — default kuota tidak pernah merespons kebutuhan "malas free tier". **Perbaikan:** default = cap = 10137 MB + cap keras `MAX_STORAGE_MB` (override tanpa bisa menaikkan).
- **(bukan bug, tapi cacat operasional) tidak ada cara melihat akun klien mana yang membebani bucket** — kini `npm run cf:monitor-clients`.

## 🧪 Verifikasi

- `npm test` — **151 file / 1272 test PASS**.
- `npx tsc --noEmit` — 0 error. `npx eslint` (4 berkas sumber yang diubah) — bersih.
- `node --check` blok `<script>` portal — OK (aturan: jangan disalin sebagai module karena `templateLabel` redeclare aman di classic script).
- `npx tsx scripts/cloudflare/monitor-client-usage.ts` — jalur "arsip kosong" OK (arsip klien hanya ada di komputer owner, bukan di worktree).

## 📝 Catatan untuk AI Selanjutnya (Handoff Notes)

- **Status billing (keputusan terkunci owner):** R2 di akun klien wajib aktif dengan payment method **milik klien**. DILARANG menaruh kartu owner di akun klien. Kalau portal menampilkan "R2 belum aktif", tindaklanjutnya = dalan gak: minta klien Enable R2 di dashboardnya sendiri.
- Monitor membutuhkan permission tambahan **Account Analytics: Read** pada token klien di `arsip-klien/<slug>/config.env`; tanpa itu skrip bilang jelas token mana yang perlu diperbarui. Angka Cloudflare tampil maksimal ~24 jam delay (metric).
- Belum dilakukan (menunggu owner): (1) contoh live 1 klien nyata untuk memvalidasi `r2StorageAdaptiveGroups` end-to-end; (2) opsional — tampilkan hasil monitor ke tab Status Klien portal; (3) opsional — uji nyata provisioning dengan klien yang sudah Enable R2.
- `requireOwnerMode()` di `/api/admin/sites` tetap berlaku (404 di deployment klien) — monitor lebih [[disimpan]] memanggil GraphQL, bukan API admin.

---

## 🧪 UJI RIIL (2026-10-27, lanjutan sesi — bukan `npm test`)

Semua uji **read-only** terhadap akun Cloudflare sungguhan (gladi, `arsip-klien/01_gladi-2026-10-24/config.env`). Tidak ada resource yang dibuat/dihapus.

### Uji 1 — `checkR2Subscription()` ke API Cloudflare asli → PASS
- Akun gladi: `activated = true` (979 ms), detail "Langganan R2 aktif."
- Jalur negatif token palsu: tidak melempar, balas "Tidak bisa memastikan status R2 (Authentication failed (status: 400))".

### Uji 2 — Monitor asli ke arsip owner → PASS (setelah 3 bug ditemukan & diperbaiki)
Perintah: `npx tsx scripts/cloudflare/monitor-client-usage.ts --path .../tamplate-portofolio/arsip-klien --days 7` (juga `--days 1` dan `--json`).

**Bug riil yang tertangkap** (unit test tidak akan pernah menemukan ini):
1. **ENOENT crash** — folder arsip tanpa `config.env` (`uji-domain/`) membuat `readFileSync` crash. **Fix:** filter `fs.existsSync(config.env)`.
2. **Field GraphQL salah** — query `sum { storageBytes }` dibalas HTTP 200 + `errors: ["unknown field \"sum\""]` + `data: null`, dan monitor lama melabelnya "tidak ada data" (menyesatkan — tampak idle). **Fix:** (a) query diganti persis docs Cloudflare (dataset storage **tidak punya `sum`**; yang benar `max { payloadSize metadataSize }` — storage R2 itu gauge, bukan counter), (b) tambah cek `json.errors` eksplisit supaya penolakan GraphQL dilaporkan jujur.
3. **Bucket 0-byte terbuang** — loop puncak pakai `bytes > prev (|| 0)` sehingga `0 > 0` false → bucket kosong tidak masuk map → salah lapor "DATA_TIDAK_TERBACA" padahal datanya 83 titik metric. **Fix:** `Math.max(bytes, get ?? 0)` — bucket 0-byte tetap tercatat. Bunyi "(LDAP analitik …)" typo juga dibersihkan.

Hasil akhir riil (gladi):
```
[OK] Gladi Resik (gladi-2026-10-24) — arsip 01_gladi-2026-10-24
  R2 langganan : R2 aktif
  Storage      : 0.0 MB dari cap 9.9 GB
  Catatan      : Aman (cap 9.9 GB)
```
83 titik metric `r2StorageAdaptiveGroups` terbaca nyata untuk bucket `media-gladi-2026-10-24` (payload/objectCount = 0 — bucket memang kosong/belum upload media). **Artinya token gladi cukup untuk analytics — catatan "Account Analytics: Read" tidak berlaku untuk token gladi ini; dataset storage datang dengan delay ~24 jam tapi titik 24 Okt–26 Okt sudah tersedia.**

### Uji 3 — Portal asli + browser ("Cek Status R2 Klien") → PASS
- Portal `npx tsx scripts/onboarding/server.ts` di PORT 4569 (worktree).
- **Jalur hijau via API** (POST `/api/verify` dengan kredensial gladi dari config.env, rahasia tidak diketik ke UI): `success=true, accountName="Anaak.setaan@gmail.com's Account", r2Activated=true, r2Message="Langganan R2 aktif."` (432 ms).
- **Jalur merah via UI browser** (kredensial palsu): tombol memanggil POST `/api/verify` (terekam network log, HTTP 200), kotak hasil muncul merah: "API Token tidak valid. Pastikan token sudah dibuat dengan izin D1, R2, dan Workers (Edit)."
- **UI ter-render** (screenshot): kotak kuning "Langkah 0 — Aktifkan R2 di akun klien dulu", teks `9,9 GB < 10 GB`, tombol "Cek Status R2 Klien", hint, dan kotak hasil inline.

### Yang belum diuji riil (handoff)
- **Jalur hijau Lewah UI** (ketik token asli di browser → kotak hijau "✓ … langganan R2 aktif") — sengaja dilewati supaya token asli tidak lewat input transkrip; endpoint-nya sendiri sudah terbukti di Uji 3 jalur API.
- **Provisioning penuh klien baru dengan R2 sudah aktif** (buat bucket + deploy Worker) — butuh akun klien nyata; jangan pakai gladi.
- **Klasifikasi BAHAYA/WASPADA** — butuh akun dengan storage > 70% cap (simulasi manual `classify()` sudah via unit path, tapi angka nyata belum ada).
