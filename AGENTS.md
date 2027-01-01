# AGENTS.md — aturan hidup (versi sedang)

Panduan wajib untuk AI di repo ini. File ini harus dibaca utuh setiap sesi.
Target: cukup pendek untuk tidak di-skip, cukup lengkap agar pagar uang/data/deploy tidak bolong.
Langkah operasional panjang ada di [`docs/agent-context/AGENTS_LENGKAP.md`](docs/agent-context/AGENTS_LENGKAP.md) — buka hanya jika tugas itu dikerjakan.
Jika arsip dan file ini berbeda, file ini + kode aktual menang.

## 0. Sesi baru & hemat token

1. Baca [`docs/tracker/INDEX_TRACKER.md`](docs/tracker/INDEX_TRACKER.md).
2. Jika [`docs/tracker/HANDOFF.md`](docs/tracker/HANDOFF.md) berstatus `jalan` atau `tertunda`, baca handoff itu dan lanjut. Jangan diagnosis ulang.
3. Baca [`SOUL.md`](SOUL.md), lalu file ini sampai habis.
4. Jangan baca di awal sesi: `ARSIP_INDEX.md`, seluruh `CHANGELOG.md`, semua log, seluruh `src/`.
5. Buka dokumen tambahan hanya sesuai tugas:
   - UI/copy/redesign → `docs/agent-context/11_UI_UX_DESIGN_RULES.md` + `.unslop-anything/chart.md`
   - ubah logika / bug / audit → `docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md`
   - env / data pribadi → `docs/agent-context/09_PRODUCT_BOUNDARY_CONTEXT.md` + `docs/product-boundary/env-inventory.md`
   - domain / DNS / deploy klien → `docs/agent-context/10_DOMAIN_INVENTORY.md`
   - beli / pindah template → **wajib** `docs/operations/template-purchase-flow.md`
   - onboarding / deploy klien / deferred R2 langkah demi langkah → `AGENTS_LENGKAP.md` + `docs/operations/GLADI_RESIK_KLIEN_PERDANA.md`
6. Akhir kerja: satu log di `docs/tracker/logs/`, geser 8 terbaru di index, perbarui handoff.
7. Fitur/bugfix template: tulis `CHANGELOG.md` di atas; baca hanya ~40 baris teratas. `APP_VERSION` = judul teratas.
8. Token hampir habis: isi `HANDOFF.md` dulu (`tertunda` + langkah berikutnya).
9. Ubah logika yang sudah ada: lapor owner, minta izin, baru eksekusi.

Ponytail: solusi paling kecil yang bekerja. Jangan tambah dependency/abstraksi tanpa perlu. Bug = akar + semua caller. Klaim selesai wajib bukti.

Standar kode: D1 parameterized (`?`), no `innerHTML`/`eval` tanpa sanitasi, no secret di client, CSRF di mutasi, owner route `requireOwnerMode()` → 404, hooks tidak kondisional, `===`/`!==`, no `any` tanpa alasan, async pakai try/catch.

## 1. Produk terkunci

- Managed service: 1 klien = 1 akun Cloudflare = 1 D1 + 1 R2 + 1 Worker. Bukan multi-tenant.
- Target full Cloudflare. Jangan desain fitur baru di atas Vercel.
- Owner menyiapkan alias email klien (`cf-<slug>@makeitbetter.my.id` via Cloudflare Email Routing → Gmail owner; jangan buat akun Gmail baru; alias otomatis dari kartu Telegram bila `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` ada) + akun Cloudflare klien, lalu deploy lewat Telegram → form `/deploy-klien` + PIN → GitHub Actions. Token 5 izin (Account Settings Read, D1 Edit, Workers Scripts Edit, KV Edit, R2 Edit) hanya diketik di form, jangan di chat. Klien tidak menyerahkan Account ID/token. Satu-satunya langkah klien: aktivasi R2 (`?onboard=<token>`). Kartu owner dilarang di akun klien. Portal `PENGELOLA_KLIEN.bat` tetap untuk beli/grant template, status, domain, cadangan.
- Resource klien (Worker/D1/R2/KV/zona) tidak dihapus kecuali permintaan tegas klien, setelah cadangan, konfirmasi per item. Bersihkan resource uji hanya di akun uji owner.
- Nomor WA owner: `platform_settings.owner_whatsapp` JSON `{number}`. Ganti via `npx tsx scripts/cloudflare/set-owner-whatsapp.ts`. Jangan hardcode.
- Login klien: `/workspace/login`. `/admin/*` redirect ke `/workspace/*`. Kredensial ada di `arsip-klien/<slug>/config.env`. Jangan commit folder itu.
- Domain owner, jangan ditukar/dipindah/dihapus: `makeitbetter.my.id` produksi, `makeitbatter.my.id` uji.
- Harga template default Rp199.000, sama untuk semua template. Tidak ada paket Lite/Pro.
- Deploy klien baru lewat `deployClient()` di GitHub Actions setelah form PIN, bukan `wrangler pages deploy` dan bukan portal laptop. Jangan pakai database owner di Worker klien.

## 2. Uang, template, checkout

Sumber detail: `docs/operations/template-purchase-flow.md`. Jangan ubah tanpa izin owner.

- Kepemilikan template = `site_template_entitlements` di D1 klien. Yang tampil = `sites.active_template_key`.
- Beli/grant template baru hanya lewat portal `PENGELOLA_KLIEN.bat`. Order ditulis di D1 owner. Jangan tulis order pembelian dari Worker/D1 klien.
- Pindah ke template yang sudah dibeli = gratis. Klien boleh ganti sendiri hanya ke template yang sudah dibeli (`PATCH /api/admin/site-template`, fail-closed ke entitlement). Template belum dibeli tampil terkunci.
- Dilarang: entitlement “semua template” saat onboarding, aktivasi tanpa entitlement (kecuali `--force` darurat tanpa order), SQL manual untuk `active_template_key`, harga beda per template tanpa keputusan owner.
- Gagal setelah entitlement tertulis → order **dipertahankan**, balasan `PARTIAL_OWNERSHIP_WRITTEN`. Jangan hapus order itu. Gagal sebelum entitlement → order baru boleh dihapus.
- Checkout publik: 1 checkout = 1 order = 1 QRIS, boleh 1..N template (`order_items`). Checkout publik hanya untuk pembeli situs baru.
- Diskon dihitung 100% server (`checkoutPricing.ts`). Kupon dan bundel **tidak ditumpuk**; pilih yang lebih besar, seri → bundel. Total bayar tidak di bawah Rp1.000. Kupon 100% tidak membuat gratis; gratis hanya aktivasi portal.
- Rincian wajib tampil: subtotal, diskon, kode unik QRIS (≤Rp999), total transfer.
- Kupon owner-only, diarsipkan bukan dihapus. Kuota direservasi atomik saat order dibuat.
- Order chat-first: owner buat dari `/workspace/system/orders`. Token checkout hanya tampil sekali (`access_token_hash` di D1) — link tidak bisa dibaca ulang. `/checkout` publik jangan dihapus.
- Urutan operasional order: cek mutasi → aktifkan → deploy.

## 3. Data, auth, media

- Next.js App Router, React 19. Middleware di `src/middleware.ts`. Jangan kembalikan `src/proxy.ts`.
- `CUSTOMER_SITE_ID` hardcoded per deployment. Auth: `jose`, cookie `site_user_token`. Mutasi: CSRF double-submit (`csrf_token` + `x-csrf-token`). Token CSRF client jangan di-cache basi; baca cookie segar.
- Endpoint mutasi API baru: pastikan lolos `checkCSRF()` di `src/middleware/csrf.ts`. Jangan masukkan mutasi admin ke allowlist publik.
- Dua DDL: `src/crud/shared/db/schema.ts` lalu `src/lib/d1-schema.ts`. Kolom tabel bersama (`sites`, `projects`, `media_assets`, `audit_logs`) wajib selaras, termasuk `projects.order_index`, `projects.cover_media_id`, `media_assets.sort_order`, `media_assets.alt_text`, `media_assets.updated_at`, dan tabel `project_narratives`. Kolom baru di tabel bersama: tambah di **kedua** berkas.
- Jangan campur `db.ref(path)` dengan `getD1Value`/`setD1Value` pada path yang sama.
- R2 video: `<base>.mp4` + `<base>-preview.mp4` + `<base>.jpg`. Jangan hapus side-car manual. Audit orphan: jalankan dry-run dulu; `--delete-orphans` destruktif.
- Polling: chat 8s aktif / 60s background; realtime 30s.

### Deferred R2

- Flag owner: `R2_PENDING` + `WIZARD_TOKEN` di `arsip-klien/<slug>/config.env`.
- D1 klien `site_settings`: `media_pending`, `wizard_token_hash`, `wizard_token_created_at`, `wizard_completed` — nilai **wajib** `JSON.stringify`.
- Pending: bucket/base URL R2 dikosongkan → gate media **503** `mediaDisabled()`, bukan 500. Binding `MEDIA_BUCKET` di-skip.
- Finalisasi: tulis D1 (`media_pending=false`, `wizard_completed=true`) **dulu**, baru hapus flag config.env.
- Wizard hanya dari `?onboard=<token>` di `window.location.search`, bukan server-read. Token 30 hari.
- Error CF 10042 tanpa flag pending = deploy gagal. Jangan aktifkan R2 pakai kartu owner.

## 4. Owner Mode

- `OWNER_MODE` dan `NEXT_PUBLIC_OWNER_MODE` selalu di-set bersamaan. Site klien dipaksa `false` oleh `deployClient()`.
- App `ownerOnly` di `src/app/workspace/desktop/registry.ts` tidak tampil di workspace klien. Saat ini termasuk Harga Jual, Order & Pembayaran, Kupon, Video Hero, Peta Bisnis.
- Route owner-only: `requireOwnerMode()` → **404 sebelum auth**. Termasuk pricing, orders, coupons, hero-style, sites/entitlements.
- Tool superadmin baru: `ownerOnly: true` + `requireOwnerMode()` + `vi.stubEnv('OWNER_MODE', 'true')` di test.
- `npm run deploy` menolak jika kedua kunci owner tidak `"true"`. Tanpa itu panel owner hilang di situs sendiri.

## 5. UI

- Arah: iOS/macOS native. Detail: `11_UI_UX_DESIGN_RULES.md`.
- Dilarang di UI baru: gradient ungu/indigo/pink, gradient text, blob, kartu dalam kartu, emoji sebagai ikon, statistik karangan, `transition-all`, `<div onClick>`, focus ring dihapus.
- Wajib: loading/empty/error/offline, keyboard + `:focus-visible`, label asli, `alt`, `prefers-reduced-motion`, terbaca di 200% zoom.
- Tampilan visual shell OS (gelas/blur, dock, spring) tidak di-redesign tanpa izin owner.
- LeafThrough: `MagazineDoc` di `site_settings` draft/published; publish max 24 halaman dan genap; binding project/contact baca CRUD runtime, jangan salin konten ke JSON layout.

## 6. Refactor

Tidak ada daftar file yang haram dipecah (keputusan owner 2026-12-25).

Boleh merapikan/memecah file jika tugas membutuhkannya. Syarat: jangan ubah perilaku tanpa izin owner; telusuri caller; diff kecil; tes area tersentuh; UI dicek di browser; satu tugas = satu area.

Risiko nyata: loop rAF (`useJellyDrag`, `InfiniteCanvasView`), rantai upload/FFmpeg, z-index store, dual-engine musik, CAS explorer, snap `Window.tsx`. Tes regresi wajib jika disentuh.

`src/components/os/utils/positionSync.ts` jangan di-rename/pindah: dynamic import menarget path itu (`useWindowPersistence.ts`, `useStickyNotes.ts`, `useDesktopLayout.ts`).

Efek/komponen yang hanya dipakai satu template demo tidak perlu disalin ke template lain kecuali owner minta.

## 7. Perintah & deploy

`npm run dev` · `npm test` · `npm run lint` · `npm run deploy` (situs owner) · Telegram **Antrean Deploy** (klien baru) · portal `PENGELOLA_KLIEN.bat` (template/status/domain/cadangan).
Env: `.env.example`. Jangan commit `.env.local` / `arsip-klien/`.
Windows: crash workerd `CreateDirectory`/`TEMP` ditangani wrapper `scripts/cloudflare/run-opennext-cloudflare-*.js`. Pakai `npm run deploy`, jangan set `TEMP` manual dulu. Jika crash muncul lagi, cek wrapper itu.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
