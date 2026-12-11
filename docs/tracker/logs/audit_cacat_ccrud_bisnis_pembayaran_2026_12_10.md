# Audit Cacat — ccrud, Alur Bisnis & Alur Pembayaran (2026-12-10)

**Tanggal:** 2026-12-10 (WIB)
**Auditor:** sesi Command Code (3 agen paralel + verifikasi manual baris-demi-baris)
**Cakupan:** `src/crud/**`, `src/app/api/**`, `src/middleware/**`, `src/lib/**`, `scripts/onboarding/**`, `scripts/cloudflare/**`, `src/lib/templates/registry.ts`
**Status:** 🟢 **Direalisasikan penuh** (2026-12-11, rilis v1.4.3) — seluruh temuan CRITICAL/HIGH/MEDIUM/LOW di bawah **sudah diperbaiki** atas perintah owner ("perbaiki semua, commit, push, dokumentasikan, deploy"). Tidak ada temuan CRITICAL yang bisa dieksploitasi pihak luar di deployment klien.

---

## 0. Realisasi Perbaikan (2026-12-11, v1.4.3)

| ID | Perbaikan | File |
|---|---|---|
| BB1 | `COALESCE(active_template_key, …)` di CLI + katalog/entitlement CLI + verifikasi tabel | `scripts/onboarding/cloud-manager.ts` |
| BB2 | Grant entitlement hanya untuk template di order `activated`; form template ditolak bila tidak ada di order (site baru berorder) | `server.ts`, `cloud-manager.ts` |
| BB3 | `listPurchasedTemplates` hanya `status = 'activated'` | `scripts/onboarding/notify-online.ts` |
| BB4 | Dedup order `(site, template)` + rollback saat verifikasi gagal | `scripts/onboarding/server.ts` |
| BB5 | Handler `error`/`close` melepas lock deploy | `scripts/onboarding/server.ts` |
| BB6 | `orderable` di `TemplateMeta` + penegakan di quote & createOrder | `registry.ts`, `quote/route.ts`, `orderService.ts` |
| BB7 | Gate `minBuild` di CLI `client:template` | `scripts/cloudflare/set-client-template.ts` |
| BB8 | Finalisasi deferred R2 di update batch CLI (modul bersama `r2-finalize.ts`) | `cloud-manager.ts`, `r2-finalize.ts`, `server.ts` |
| BB9 | Cermin `ACTIVE_TEMPLATE_KEY` arsip dari nilai D1 | `server.ts`, `cloud-manager.ts` |
| PM1 | Guard bentrok nominal/slug di `activateOrder` jalur late | `orderService.ts` |
| PM2 | Escape nama/slug pembeli di 3 email | `orderService.ts` |
| PM3 (F5) | Re-reserve kupon di `uploadPaymentProof` late & `activateOrder` | `orderService.ts` |
| PM4 (F2) | `releaseCouponRedemption` melempar; pemanggil sweep/cleanup log eksplisit | `couponService.ts`, `orderService.ts` |
| PM5 (F3) | Catch UNIQUE slug + nominal di `reopenOrder` | `orderService.ts` |
| PM6 (F6) | `evaluateCoupon` cek kuota penuh | `couponService.ts` |
| PM7 (F7) | Grant ulang entitlement bila site ada tetapi 0 entitlement (idempoten) | `server.ts`, `cloud-manager.ts` |
| PM8 | Hapus objek R2 bukti lama saat diganti / yatim saat ditolak | `orderService.ts`, `proof-upload/route.ts` |
| F8 | Validator kupon ketat (`kind`, `appliesTo`, `isActive`, `archiveCoupon` rowcount) | `checkoutPricing.ts`, `couponService.ts` |
| F9 | Komentar `resolveBundlePercent` diselaraskan dengan kode | `checkoutPricing.ts` |
| CR1 | `consumeResetToken` cek `committed` | `passwordResetService.ts` |
| CR2 | `validateSiteMutationRequest` ikat `siteId` + implementasi `checkCsrf` | `siteMutationAuth.ts` |
| CR3 | `revokeEntitlement` mengembalikan hasil sebenarnya | `templateEntitlementsService.ts` |
| CR4 | Reset memo bootstrap crud saat statement gagal | `crud/shared/db/connection.ts` |
| CR5 | storage-stats baca `projectSqlService.getProjectsSql(SITE_ID)` | `storage-stats/route.ts` |
| CR6 | `getClientIP` hanya percaya `cf-connecting-ip` di belakang edge CF | `security/request.ts` |
| CR7 | `set`/`update`/`push` bersarang memakai CAS + retry (`commitNestedWrite`) | `src/lib/database.ts` |

**Verifikasi:** `tsc --noEmit` 0 error, `eslint src` 0 error, **175 file / 1459 test PASS**. Test yang disesuaikan: `orderService.test.ts` (satu mock guard PM1), `storage-stats/route.test.ts` (mock `projectSqlService`), `couponService` defensif kuota. CHANGELOG `[1.4.3]` + `APP_VERSION` sinkron.

---

## 1. Temuan Awal (dokumen historis)

## Ringkasan Temuan Terverifikasi

### A. Alur Pembayaran

| ID | Severity | Temuan | Lokasi |
|---|---|---|---|
| PM1 | MEDIUM | `activateOrder` jalur late (`allowExpired`) UPDATE `expired → waiting_verification` tanpa try/catch; nominal/slug sudah dipakai order lain → UNIQUE violation → 500. Uang sudah masuk tapi tidak bisa diaktifkan dari panel. | `src/lib/services/orderService.ts:1471-1484` |
| PM2 | MEDIUM | `buyerName` (input publik tanpa validasi) disisipkan mentah ke body HTML 3 email (order/expired/canceled). `sendActivationEmail` sudah escape, 3 lainnya tidak. Vektor phishing. | `orderService.ts:505,529,583,601,660,681` |
| PM3 (F5) | MEDIUM-LOW | Pembayaran telat (jalur `uploadPaymentProof` expired + `activateOrder allowExpired`) tidak me-reserve ulang kuota kupon → `redeemed_count` undercount. `reopenOrder` sudah reserve ulang, jalur late terlewat. | `orderService.ts:1240-1423, 1464-1484` |
| PM4 (F2 residu) | LOW | `releaseCouponRedemption` menelan error DELETE-nya sendiri → kalau DELETE gagal (D1 transien), slot kuota hangus permanen. | `src/lib/services/couponService.ts:342-349` |
| PM5 (F3 residu) | LOW | Catch UNIQUE di `reopenOrder` hanya kenali `'amount'`; bentrok `desired_slug` saat race dengan checkout baru tetap 500. | `orderService.ts:1834-1843` |
| PM6 (F6) | LOW | `evaluateCoupon` tidak cek kuota penuh → quote menampilkan diskon yang ditolak checkout (`COUPON_EXHAUSTED`). | `couponService.ts:237-287` |
| PM7 (F7) | LOW | Grant entitlement dibungkus `if (siteWasNew)`; provision crash setelah INSERT site → retry melihat site bukan baru → template yang dibayar tidak pernah di-grant. `INSERT OR IGNORE` idempoten, bisa aman diulang. | `scripts/onboarding/server.ts:521,547,561-574` |
| PM8 | LOW | Re-upload bukti menimpa `payment_proof_url` tanpa hapus objek R2 lama; bukti ditolak setelah upload juga meninggalkan objek yatim (PII). | `orderService.ts:1322-1339`, `src/app/api/billing/orders/[orderId]/proof-upload/route.ts:96-122` |

**F1, F3 (guard amount), F4 sudah diperbaiki** (log audit 2026-11-21 §6).

### B. Alur Bisnis

| ID | Severity | Temuan | Lokasi |
|---|---|---|---|
| BB1 | HIGH | CLI onboarding (`cloud-manager.ts`, jalur GitHub Actions/HP) menimpa `active_template_key = excluded.active_template_key` **tanpa COALESCE** dan tanpa cek entitlement — re-provision/update klien lama dengan default `os-desktop` mengembalikan template berbayar (Rp199.000) diam-diam. Portal sudah benar (`COALESCE`). Melanggar doc terkunci §9.2 & §9.6. | `scripts/onboarding/cloud-manager.ts:311-324` vs `server.ts:528` |
| BB2 | HIGH | Onboarding site baru memberi entitlement `templateKey` dari form **tanpa verifikasi order** di D1 owner — owner salah pilih form → klien dapat template gratis dengan harga fiktif Rp199.000. Melanggar doc §9.5. | `scripts/onboarding/server.ts:553-561` |
| BB3 | MEDIUM | `listPurchasedTemplates` menghitung `waiting_verification` (bukti belum diverifikasi) sebagai "lunas" — doc §5 bilang "semua order lunas". Klien dengan bukti palsu dapat template bila owner onboard sebelum verifikasi. | `scripts/onboarding/notify-online.ts:123,146` |
| BB4 | MEDIUM | Order portal bisa dobel: INSERT `template_tambahan` tanpa dedup DB, dan verify baca-balik yang melempar membuat `orderId` null → rollback tidak jalan → order hantu tetap tersimpan; retry pembelian = order kedua. | `scripts/onboarding/server.ts:283-322, 1476-1496` |
| BB5 | MEDIUM | Lock deploy portal bisa macet permanen: `deployInProgress=true` dipasang sebelum body diterima, handler `data/end` tanpa listener `error`/`close`/`aborted` → tab ditutup saat upload = lock tidak pernah dilepas sampai restart. | `scripts/onboarding/server.ts:1094-1203` |
| BB6 | MEDIUM | `orderable` tidak ada di `src/lib/templates/registry.ts` (sumber kebenaran checkout/quote/orderService) — hanya ada di `src/components/landing/templates.ts` (lapisan marketing). Doc terkunci §12 menyuruh "ubah `orderable` jadi false" untuk menghentikan penjualan, tapi API checkout tetap menerima semua template registry. Klaim doc menyesatkan operasional. | registry.ts:8-47 vs landing/templates.ts:82 |
| BB7 | MEDIUM | CLI `set-client-template` tidak menerapkan gate versi `minBuild` (portal menerapkan) — owner bisa mengaktifkan leafthrough di build < 1.4.0 → situs rusak. | `scripts/cloudflare/set-client-template.ts:67-257` |
| BB8 | MEDIUM | CLI `handleUpdate` (update batch) tidak memfinalisasi deferred R2 (`finalizeDeferredMediaInD1` + hapus `R2_PENDING`) — klien yang sudah aktivasi R2 tetap terkunci upload sampai owner klik "Selesaikan Setup" di portal. | `cloud-manager.ts:690-791` vs `server.ts:2326-2336` |
| BB9 | LOW | Re-provision portal menulis `ACTIVE_TEMPLATE_KEY` form ke arsip `config.env` padahal D1 mempertahankan nilai lama (COALESCE) → cermin arsip dan D1 tidak sinkron. | `server.ts:789-809` |

### C. Customer CRUD (ccrud)

| ID | Severity | Temuan | Lokasi |
|---|---|---|---|
| CR1 | MEDIUM | `consumeResetToken` mengabaikan flag `committed` dari transaksi CAS — saat CAS gagal commit (3 retry), fungsi tetap mengembalikan `userId` → token reset "sekali pakai" bisa dipakai dua kali bersamaan (last-write-wins). Docstring mengklaim garansi yang tidak benar. Route `forgot-password`/`reset-password` masih hidup di `src/app/api/auth/`. | `src/lib/services/passwordResetService.ts:93-109` + `src/lib/database.ts:272-273` |
| CR2 | MEDIUM | `validateSiteMutationRequest` mengabaikan parameter `siteId` (tidak pernah dibandingkan dengan `session.siteId`) dan `checkCsrf` diam-diam no-op — kontrak API bohong. Mitigasi saat ini hanya asumsi "1 D1 = 1 site". | `src/lib/admin/siteMutationAuth.ts:7-17` |
| CR3 | MEDIUM | `revokeEntitlement` selalu mengembalikan `false` — `queryD1` untuk DELETE mengembalikan `results: []` sehingga `result.length > 0` tidak pernah true. Admin selalu melihat 404 "Entitlement not found" padahal baris sudah terhapus (audit log tetap tertulis). | `src/lib/services/templateEntitlementsService.ts:125-132` |
| CR4 | MEDIUM-LOW | `bootstrapD1Schema` versi crud mem-memo promise yang resolve walau statement DDL gagal (try/catch menelan) — tabel gagal dibuat saat burst D1 tidak pernah dicoba ulang selama umur isolate. | `src/crud/shared/db/connection.ts:137-159` |
| CR5 | MEDIUM-LOW | `GET /api/admin/storage-stats` menghitung referensi media dari KV legacy `db.ref('projects')` sementara CRUD live menulis tabel relasional — untuk tenant (bukan `default-site`) referensi selalu 0 → deteksi orphan/dangling salah. | `storage-stats/route.ts:93-99` vs `projectService.ts:191-205` |
| CR6 | LOW | `getClientIP` percaya `cf-connecting-ip` tanpa verifikasi deployment di belakang Cloudflare — di runtime non-CF (next dev/start) header bisa di-spoof → semua rate limit per-IP bisa di-bypass rotasi header. | `src/lib/security/request.ts:22-46` |
| CR7 | LOW | `db.ref().update()`/`push()` read-modify-write tanpa CAS — dua tab admin menulis `settings` bersamaan = field salah satu hilang diam-diam. | `src/lib/database.ts:308-335` |

---

## Diverifikasi AMAN (bukan cacat)

- **Uang:** nominal 100% server, best-of seri→bundel, clamp Rp1.000, alokasi diskon presisi, reservasi kupon atomik satu statement, kode unik QRIS + retry race, guard aktivasi ganda (`activating`), sweep tidak menghapus order yang baru bayar.
- **SQL injection:** semua query ccrud/projectSqlService memakai binding param.
- **Auth:** JWT `jose` + binding siteId di middleware, CSRF double-submit timing-safe, `requireOwnerMode()` → 404 fail-closed.
- **Setup:** `INSERT ... WHERE NOT EXISTS` atomik anti-race 2 admin.
- **F1/F3/F4** audit sebelumnya sudah diperbaiki di kode.

## Rekomendasi urutan perbaikan

1. **BB1** (1 baris COALESCE di `cloud-manager.ts:316`) — template berbayar hilang diam-diam.
2. **BB2 + BB3** — hanya grant template yang terbukti di order `activated`.
3. **PM1 + PM2** — wrap UPDATE late + escape `buyerName` di 3 email.
4. **CR1 + CR3** — cek `committed` di reset token; ganti return `revokeEntitlement` pakai `changes`/SELECT balik.
5. **BB4 + BB5 + BB6** — dedup order portal, handler `close`/`error` di lock deploy, implementasikan `orderable` di registry atau koreksi doc §12.
6. **PM3 (F5), BB7, BB8** — konsistensi jalur CLI dengan portal.
