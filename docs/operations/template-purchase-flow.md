# Alur Bisnis: Pembelian & Aktivasi Template

**Status:** Berlaku sejak v1.3.92 (2026-11-18)
**Pemilik keputusan:** owner (jangan diubah tanpa izin eksplisit)
**Kode utama:** `scripts/onboarding/template-purchase.ts`, `scripts/onboarding/server.ts` (`/api/client-template`), `scripts/cloudflare/backfill-template-entitlements.ts`, `scripts/cloudflare/set-client-template.ts`

---

## 1. Aturan bisnis yang terkunci

| Aturan | Konsekuensi teknis |
|---|---|
| Setiap template dijual **terpisah** Rp199.000 (harga default = panel Harga Jual) | Satu pembelian = satu baris `orders` di D1 owner |
| Klien hanya memiliki template yang **sudah dibayar** | Satu baris `site_template_entitlements` per template di D1 klien |
| Pindah ke template yang **sudah dibeli = gratis** | Tidak ada order baru; cukup update `sites.active_template_key` |
| Klien **hanya boleh mengganti ke template yang sudah dibeli** | Keputusan owner 2026-12-18: self-service switcher di `/workspace` (`PATCH /api/admin/site-template`) dicek **fail-closed** ke `site_template_entitlements` & `sites.status === 'active'`; template belum dibeli tampil terkunci dengan upsell |
| Pembelian/grant template baru lewat **portal lokal** (`PENGELOLA_KLIEN.bat`) | Portal punya kredensial D1 klien + akses D1 owner untuk mencatat order dan menulis entitlement |
| Membeli template B **tidak** mengulang onboarding | Tidak ada provisioning/deploy baru; ketiga template sudah ikut ter-build |
| Template yang tampil = `sites.active_template_key` | Situs berganti ≤60 detik (ISR), admin menyesuaikan setelah refresh |

Harga semua template sama. Tidak ada paket Lite/Pro, tidak ada langganan.

---

## 2. Sumber kebenaran (jangan dicampur)

| Data | Lokasi | Siapa yang menulis |
|---|---|---|
| Template yang tampil | D1 **klien** → `sites.active_template_key` | Portal (`POST /api/client-template`), CLI owner (dengan guard) |
| Template yang dimiliki | D1 **klien** → `site_template_entitlements` (UNIQUE `site_id + template_id`) | Portal saat pembelian; onboarding saat site baru; backfill untuk klien lama |
| Bukti pendapatan | D1 **owner** → `orders` (tampil di panel **Order & Pembayaran**) | Portal (`payment_method='template_tambahan'`), backfill (`'migrasi_historis'`) |
| Katalog template | D1 **klien** → `portfolio_templates` | Di-upsert dari `src/lib/templates/registry.ts` |
| Cermin arsip | `arsip-klien/<folder>/config.env` → `ACTIVE_TEMPLATE_KEY` | Portal/CLI setelah aktivasi (agar re-provision tidak mengembalikan template lama) |

Tautan dua arah tanpa kolom baru: entitlement menyimpan `granted_by = "portal:<orderId>"`.

**D1 owner hanya menyimpan order** (`site_id`, slug, nominal, status) — bukan konten, bukan
entitlement, bukan `active_template_key` klien. Panel admin owner juga tidak memegang kredensial
D1 klien sehingga tidak bisa membaca kepemilikan template. Karena itu pembelian wajib dicatat
oleh portal (satu-satunya proses yang memegang dua set kredensial sekaligus).

**Bukti invarian "klien hanya bisa ganti ke template berhak" (diperbarui 2026-12-18, `src/`):**

- `PATCH /api/admin/site-template` hanya mengubah `sites.active_template_key` jika `templateEntitlementsService.hasAccess(siteId, templateKey)` **fail-closed** mengembalikan `true` (`403` jika belum dibeli, `503` jika lookup D1 gagal) dan `sites.status === 'active'`.
- Penulis entitlement (`site_template_entitlements`) di dalam app semuanya digerbangi `requireOwnerMode()`
  (`src/app/api/admin/sites/[siteId]/entitlements/route.ts`,
  `src/app/api/admin/sites/route.ts`) → di deployment klien `OWNER_MODE=false` (dipaksa
  `deployClient`) sehingga route dibalas **404** sebelum auth. Klien tidak pernah bisa menambah entitlement sendiri.
- `src/crud/shared/db/seed.ts` hanya memberi `os-desktop` (price 0, `granted_by='system'`) pada
  jalur `/setup` lama yang sudah mati di deployment hasil portal.

---

## 3. Alur A — klien membeli template baru (mis. dari macOS ke Infinite Canvas)

1. Klien menghubungi owner (WhatsApp) dan membayar Rp199.000.
2. Owner buka `PENGELOLA_KLIEN.bat` → **Status Board** → **Detail Klien** → seksi
   **Template & Pembelian**.
3. Pilih template yang belum dimiliki, isi harga (default Harga Jual, boleh diskon
   Rp50.000–Rp50.000.000), WhatsApp pembeli, catatan → **Catat Pembelian + Aktifkan**.
4. Server melakukan (berurutan):
   1. validasi folder, template key, dan invarian D1 (tepat 1 baris `sites`, `CUSTOMER_SITE_ID` cocok);
   2. cek versi deployment (lihat §7);
   3. `INSERT orders` di D1 owner (status `activated`, `payment_method='template_tambahan'`) + verifikasi;
   4. `INSERT site_template_entitlements` di D1 klien (`granted_by="portal:<orderId>"`) + verifikasi;
   5. `UPDATE sites.active_template_key` + verifikasi baca balik;
   6. `INSERT audit_logs` klien (`template_purchased`);
   7. sinkron `ACTIVE_TEMPLATE_KEY` di arsip.
5. Tidak ada build/deploy. Situs berganti ≤60 detik.

Jika langkah 4–7 gagal **setelah** entitlement tersimpan, order **dipertahankan** dan UI
menampilkan pesan `PARTIAL_OWNERSHIP_WRITTEN`: klien memang sudah membeli, aktivasi cukup
diulang (gratis). Jika entitlement belum tersimpan, order yang baru dibuat dihapus kembali
(tidak ada pendapatan palsu di panel).

---

## 4. Alur B — klien kembali ke template yang sudah dibeli (gratis)

1. Detail Klien → seksi Template & Pembelian → tombol **Aktifkan (gratis)** pada template berbadge **DIMILIKI**.
2. Server hanya mengubah `active_template_key` + audit (`template_activated`). **Tidak ada order baru.**
3. Kalau template itu sudah aktif → server membalas “sudah aktif”, tanpa menulis apa pun.

---

## 5. Alur C — onboarding klien baru

Saat portal melakukan provisioning (`scripts/onboarding/server.ts`, STEP 4):

- Katalog `portfolio_templates` di-upsert dari registry (idempoten).
- Site **baru** hanya mendapat entitlement untuk template yang **terbukti dibayar**:
  semua template pada `order_items` dari **semua order `activated`** milik slug
  tersebut (fallback `orders.template_id` untuk order lama). Harga yang dicatat =
  `order_items.final_price` (harga efektif setelah diskon); harga default hanya
  untuk order lama tanpa rincian item.
  - Template yang dipilih di form onboarding hanya ikut digrant bila memang ada
    di order, **atau** bila slug tidak punya order sama sekali (deploy
    demo/manual atas keputusan owner). Site baru dengan order tetapi template form
    tidak ada di order → provisioning **ditolak** (mencegah template gratis).
  - Order `waiting_verification` (bukti belum diverifikasi) **tidak** dihitung
    sebagai lunas.
  - Provisioning **ditolak** jika slug masih punya order hidup
    (`pending_payment` / `waiting_verification` / `activating`). Urutan wajib:
    cek mutasi → aktifkan → deploy. Query D1 owner yang gagal juga menolak
    provision, tidak dianggap deploy demo.
- Re-provision **tidak** menimpa `active_template_key` (dulu ditimpa; sekarang
  `COALESCE(active_template_key, excluded.active_template_key)`). Entitlement baru
  hanya diberikan bila site **belum punya satu pun entitlement** (jendela crash:
  site tersimpan tetapi grant sempat gagal) — `INSERT OR IGNORE` idempoten, jadi
  re-provision yang sehat tidak pernah membagikan template gratis. Jalur CLI
  (`cloud-manager.ts`) kini mengikuti aturan yang sama dengan portal.
- Cermin `ACTIVE_TEMPLATE_KEY` di arsip ditulis dari **nilai D1 setelah seed**
  (bukan nilai form), supaya re-provision tidak mengembalikan template lama.

---

## 6. Alur D — klien lama (sebelum v1.3.92)

Klien yang sudah onboard sebelum fitur ini belum punya katalog/entitlement. Jalankan:

```bash
# 1. Lihat rencana (tidak menulis)
npx tsx scripts/cloudflare/backfill-template-entitlements.ts

# 2. Terapkan (katalog + entitlement + order historis di D1 owner)
npx tsx scripts/cloudflare/backfill-template-entitlements.ts --apply

# Opsi:
#   --no-orders        hanya entitlement (tanpa order historis)
#   --folder <nama>    satu klien saja
```

Aturan backfill:

- Hanya mengisi template yang **sedang aktif** di `sites.active_template_key` (klien sudah membayarnya).
- `purchased_at` = `sites.created_at`; `price` = 199.000; `granted_by='migrasi-1.3.92'`.
- Order historis didedupe: kalau sudah ada order untuk site/template itu (atau order lama tanpa
  `template_id`), tidak dibuat lagi.
- **Tidak** mengubah `active_template_key`, **tidak** mengubah arsip, **tidak** menyentuh konten.
- Idempoten: aman dijalankan berulang.

Folder tanpa kredensial D1 klien (mis. `00_site-owner`) dilewati dengan status `[SKIP]`,
bukan dianggap gagal.

---

## 7. Gate versi deployment

| Versi deployment | Perilaku |
|---|---|
| < v1.3.88 | Aktivasi ke `infinite-canvas`/`spatial-gallery` **diblokir** (konten canvas/spatial belum lengkap) |
| v1.3.88–v1.3.89 | Diizinkan dengan **peringatan** (menu admin belum disaring per template) |
| ≥ v1.3.90 | Tanpa peringatan |
| < v1.4.0 | Aktivasi ke `leafthrough` **diblokir** (`minBuild` di registry; build lama belum punya editor majalah) |
| ≥ v1.4.0 | `leafthrough` lolos tanpa peringatan |

Versi dibaca dari `/api/health` klien. Template `os-desktop` tidak diblokir (default semua build).
`minBuild` per template dibaca dari `src/lib/templates/registry.ts`; portal menampilkan alasannya
di kartu template ("butuh build ≥ v…").

---

## 8. Jalur CLI owner (bukan jalur penjualan)

`npm run client:template -- <folder-arsip> <template-key>`

- **Menolak** aktivasi template yang tidak punya entitlement.
- `--force` = darurat: template tetap diaktifkan, **tetapi tidak membuat order**.
- Pembelian template baru **wajib** lewat portal supaya tercatat di panel owner.
- Selalu menyinkronkan `ACTIVE_TEMPLATE_KEY` arsip dan memverifikasi baca balik.

---

## 9. Yang DILARANG (agar tidak salah kaprah)

1. **Jangan** mengizinkan `PATCH /api/admin/site-template` atau UI klien mengaktifkan template tanpa verifikasi fail-closed terhadap `site_template_entitlements` (atau memberi route klien untuk menulis `site_template_entitlements`).
2. **Jangan** mengaktifkan template tanpa entitlement (kecuali `--force` darurat yang dicatat di portal owner).
3. **Jangan** membuat order pembelian template dari sisi klien/Worker klien — panel owner tidak bisa membacanya.
4. **Jangan** menghapus order yang dibuat saat kepemilikan sudah tercatat (`PARTIAL_OWNERSHIP_WRITTEN`) — itu bukti pendapatan.
5. **Jangan** memberi entitlement “semua template” saat onboarding/re-provision. Hanya template yang dibayar.
6. **Jangan** memakai SQL manual untuk mengubah `active_template_key`; pakai portal/CLI agar arsip & audit ikut sinkron.
7. **Jangan** mengubah harga template per template tanpa keputusan owner: satu harga berlaku untuk semua template.

---

## 10. Bukti verifikasi (v1.3.92)

- `scripts/onboarding/template-purchase.test.ts`: 22 test (validasi harga, gate versi, keputusan aksi,
  baca state, katalog, pembelian/aktivasi/noop, partial error, audit gagal tidak membatalkan aktivasi).
- Backfill dry-run nyata terhadap D1 gladi: rencana `entitlement BARU + order ORD-MIG-…`; folder
  `00_site-owner` `[SKIP]` karena bukan klien portal.
- Endpoint portal diuji langsung (GET state, tolak aktivasi tanpa pembelian, noop, dan pembelian
  penuh dengan rollback) — lihat `docs/tracker/logs/fitur_pembelian_template_portal_2026_11_18.md`.
- Setelah perubahan: gladi kembali ke `os-desktop`, tanpa entitlement/order/audit sisa uji.

---

## 11. Checkout multi-template & kupon (v1.3.93)

Berlaku **hanya untuk pembeli situs baru** lewat `/checkout`. Klien lama tetap lewat portal
(Alur A) — slug yang sudah `activated` tidak bisa dipakai checkout publik.

### 11.1 Satu order, banyak item

- Pembeli memilih 1..N template. Semua dibayar dalam **satu tagihan QRIS**.
- `orders` menyimpan total + rincian ringkas: `subtotal`, `discount_total`, `coupon_code`,
  `amount` (total setelah diskon + kode unik QRIS).
- `order_items` menyimpan satu baris per template: `list_price`, `discount_amount`, `final_price`.
  Jumlah `final_price` selalu = `subtotal − discount_total`.
- Alasan tidak membuat satu order per template: `UNIQUE INDEX idx_orders_amount_active` +
  nominal QRIS unik (offset 1–999) membuat dua order senilai sama tidak mungkin aktif bersamaan.

### 11.2 Diskon

| Sumber | Aturan |
|---|---|
| Bundel otomatis | `platform_settings.bundle_discount` (`{ tiers: [{ minItems, percent }] }`). Default 2→10%, 3→15%. Maks 5 tier, maks 50%. |
| Kupon | `coupons` di D1 owner. Persen (1–90, opsional maks rupiah) atau nominal (≥Rp1.000). Opsional minimal belanja, jadwal WIB, kuota total, batas per email. |
| Penggabungan | **Best-of, bukan tumpuk.** Kupon hanya dipakai bila potongannya **lebih besar** dari bundel. Seri → bundel. |
| Batas bawah | Total tidak pernah < **Rp1.000**. Gratis penuh hanya lewat aktivasi gratis portal. |

### 11.3 Anti-fraud

- Diskon & total dihitung ulang server saat order dibuat (`createOrder`), bukan dari body klien.
- Kuota kupon direservasi atomik (`INSERT ... SELECT ... WHERE COUNT < kuota`) di transaksi tulis
  SQLite; kegagalan reservasi menghapus order yang baru dibuat.
- Reservasi dilepas saat order `expired`/`canceled`; kupon tidak hangus karena checkout tak dibayar.
- Order yang dibuka kembali (`reopen`) dari `canceled` **me-reserve ulang** kuota kuponnya
  (idempoten untuk order `failed` yang reservasinya belum dilepas). Bila kuota sudah penuh,
  reopen tetap jalan — uang pembeli sudah masuk — dan hanya dicatat sebagai warning.
- `max_per_email` best-effort (pembeli bisa ganti email) — kuota total & jadwal adalah pengaman utama.
- Pesan error kupon selalu generik ("tidak valid atau sudah tidak berlaku") agar kode tidak bisa ditebak.
- Kupon tidak dihapus permanen — hanya `archived_at`.
- Kode yang diketik pembeli tetapi belum ditekan **Terapkan** memblokir submit checkout
  (mencegah pembeli tertagih harga penuh tanpa sadar).

### 11.4 Panel owner

- **Harga Jual** → editor tier diskon bundel.
- **Kupon Diskon** (`/admin/system/coupons`, `ownerOnly`) → buat/ubah/arsipkan kupon, lihat pemakaian
  dan total potongan. API `/api/admin/coupons` = owner-mode + auth + CSRF + audit.
- **Buat Pesanan** (panel owner) → pilih beberapa template + kupon opsional; kotak link checkout
  menampilkan nominal yang harus masuk. Semua tetap dihitung server.

### 11.5 Order lama

`npx tsx scripts/cloudflare/backfill-order-items.ts` (dry-run default, `--apply`, `--limit N`)
membuat satu `order_items` dari `orders.template_id` lama dan mengisi `subtotal`/`discount_total`
bila masih kosong. Tidak mengubah `amount`.

### 11.5b Deploy & skema D1

`npm run deploy` **tidak** menjalankan bootstrap skema. Sejak v1.3.93, `POST /api/billing/checkout`
dan `/api/admin/coupons` memanggil `bootstrapD1Schema()` (idempoten, sekali per isolate) supaya
checkout/panel kupon tidak gagal pada deployment yang belum pernah menulis konten sejak upgrade.
Tetap disarankan menjalankan `npm run cf:bootstrap` sekali setelah deploy (atau sebelum
mengumumkan fitur) agar tabel/kolom baru pasti ada.

### 11.6 Verifikasi

- `src/lib/services/checkoutPricing.test.ts` — 26 test (bundel, best-of, batas bawah, alokasi item,
  validasi kupon, generator kode).
- `src/lib/services/couponService.test.ts` — 15 test (validasi, status, evaluasi, reservasi atomik).

---

## 12. Template LeafThrough (v1.4.0)

LeafThrough dijual dengan harga yang sama seperti template lain (panel **Harga Jual**), tetapi
punya gerbang versi sendiri:

- `TemplateMeta.minBuild = '1.4.0'` di `src/lib/templates/registry.ts`.
- `TemplateMeta.orderable` (sejak v1.4.3) adalah **sakelar jual yang ditegakkan
  di server**: `orderable: false` membuat `POST /api/billing/quote` dan
  `createOrder` menolak template tersebut; `true`/absen = bisa dijual. Landing
  page masih punya flag marketing sendiri di `src/components/landing/templates.ts`
  (untuk menyembunyikan tombol), tetapi penjualan lewat API ditentukan registry.
- Portal **menolak** aktivasi ke LeafThrough bila build klien < v1.4.0 (`checkTemplateVersionGate`
  dan cerminnya di `scripts/onboarding/public/index.html`). CLI `client:template`
  juga menerapkan gate yang sama (sejak v1.4.3).
- Build v1.4.0+ memuat editor majalah (`/admin` app **Majalah**) dan renderer publik
  (`LeafThroughSite`) yang membaca dokumen `published` dari `site_settings`.
- Sebelum klien menyusun majalah, homepage LeafThrough menampilkan scaffold 4 halaman
  (cover, 2 halaman kosong, back cover) — bukan halaman putih dan bukan auto-fill data pribadi.
- Batas 24 halaman berlaku saat publish; jumlah halaman harus genap. Cover di kanan, back cover
  di kiri, halaman dalam berpasangan.
- Katalog owner disinkronkan oleh `npm run cf:bootstrap` (`--apply-schema` memanggil
  `syncTemplateCatalog`), dan onboarding klien baru meng-upsert katalog dari registry.
- `orderable: true` sudah ada di kode v1.4.0 dan **sudah live di produksi sejak 2026-12-08**
  (health `1.4.0`, Worker `15b98633`). Jangan deploy ulang tanpa perintah eksplisit owner.
  Untuk membatalkan penjualan, ubah `orderable` menjadi `false` lalu build+deploy ulang
  (nilai ini build-time, bukan sakelar runtime).
