# Tracker Log: Keamanan Checkout — 5 Lapisan Anti-Spam & Anti-Fake Order (v1.6.8, 2026-12-17)

**Status:** 🟢 Completed & lolos review adversarial terpisah — **belum deploy**
**Tanggal:** 2026-12-17

## 🛠️ File yang Dimodifikasi / Ditambahkan

| File | Perubahan |
|---|---|
| `src/lib/security/checkoutAntiSpam.ts` | Baru: helper `normalizeWhatsappForLimit` (`0062`/`620`/`+62`/`08`/`8xx`), `validateAntiSpamFields` (honeypot `mib_hp_code` & `website` + `formElapsedMs >= 2000`), `verifyTurnstileToken` (fail-closed, batas 2048 karakter, `action === 'checkout'`, verifikasi `hostname`, timeout 5 dtk). |
| `src/app/api/billing/checkout/route.ts` | Tambah guard `isStorefrontDeployment()` di GET & POST, validasi JSON plain object, honeypot + fill-time, verifikasi Turnstile (`getClientIP`), rate limit per WA kanonik, batas maks 2 order aktif (`pending_payment` belum expired atau `waiting_verification`) per Email/WA, simpan WA kanonik bersih, dan log bila CAS rate-limit contention. |
| `src/lib/services/orderService.ts` | Persingkat `PENDING_PAYMENT_EXPIRY_HOURS` 24 → **4 jam** (`UNIQUE_POOL_RELEASE_AGE_HOURS = 2`), perketat `validateBuyerIdentity` (tolak `..` di email & batasi panjang/karakter `buyerWhatsapp <= 32`), hentikan notifikasi Telegram pada fase `pending_payment` (termasuk saat email gagal — hanya `console.warn`, Telegram aktif di konfirmasi bayar). |
| `src/lib/services/slugService.ts` | Pastikan order `waiting_verification` & `activating` (sudah dibayar) selalu menahan slug tanpa terikat batas 4 jam `pending_payment`. |
| `src/app/checkout/CheckoutForm.tsx` & `checkout.css` | Tambah honeypot non-autofill (`mib_hp_code`), timer monotonik `performance.now()`, widget Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) dengan auto-reset expired & tombol muat ulang saat error skrip, guard `submittingRef` anti double-submit, dan `try/catch` `res.json()`. |
| `src/middleware/utils.ts` | Izinkan `https://challenges.cloudflare.com` pada CSP `script-src` dan `frame-src`. |
| `.env.example`, `docs/product-boundary/env-inventory.md`, `docs/operations/checkout-anti-spam-cloudflare.md` | Dokumentasi env `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` + panduan klik-per-klik aktivasi Turnstile, Bot Fight Mode, dan WAF Rate Limiting untuk `makeitbetter.my.id`. |
| `src/lib/security/checkoutAntiSpam.test.ts` & `src/app/api/billing/checkout/route.test.ts` | Tes regresi baru untuk semua lapisan anti-spam dan temuan review adversarial. |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.6.7` → `1.6.8` + entri `[1.6.8]`. |

## 🛡️ Review Adversarial (`12_CODE_QUALITY_BUG_HUNTING.md` §9)

Dijalankan oleh subagent konteks terpisah. Seluruh temuan kritis & penting langsung diperbaiki sebelum verifikasi akhir:
- **[🚨 DARURAT]** Typo import `getClientIp` → diperbaiki ke `getClientIP`.
- **[🔴 Fatal]** Bypass WA via karakter/prefix (`0062`/`620`/`8xx`/`(0812)`) & `buyerWhatsapp` multi-MB → diperbaiki di `validateBuyerIdentity` + `normalizeWhatsappForLimit` + simpan WA kanonik.
- **[🔴 Fatal]** Bypass tunda Telegram lewat Resend HTTP 422 → alert Telegram email gagal dihapus dari fase `pending_payment`.
- **[🟠 Penting]** Regresi `slugService` order `waiting_verification` > 4 jam terbaca tersedia → diperbaiki (`waiting_verification`/`activating` tidak dibatasi `expires_at`).
- **[🟠 Penting]** Reset kuota pending lewat `proofUrl` palsu → kuota 2 order aktif kini mencakup `pending_payment` & `waiting_verification`.
- **[🟠 Penting]** Payload JSON `null` 500, token >2048 char, `action`/`hostname` Turnstile, honeypot `website` rawan autofill, deadlock Turnstile script error/expired, & double-submit → seluruhnya ditutup.

## ✅ Verifikasi

- `npx tsc --noEmit -p tsconfig.json`: **0 error**.
- `npx eslint src`: **0 error, 0 warning** (setelah hapus dead function `formatTemplateNames`).
- `npx vitest run`: **226/227 file (1.790/1.791)** di run paralel (1 timeout CPU di `MagazineEditor.test.tsx`), lalu re-run terarah **8/8 file / 99/99 tes PASS** (termasuk `MagazineEditor.test.tsx`, `orderService.test.ts`, `checkoutAntiSpam.test.ts`, `route.test.ts`, `slugService.test.ts`, `CheckoutForm.test.tsx`, `constants.test.ts`).
- **Langkah manual owner di Cloudflare Dashboard:** aktivasi Turnstile widget + `wrangler secret put TURNSTILE_SECRET_KEY` + Bot Fight Mode + WAF Rate Limiting (lihat `docs/operations/checkout-anti-spam-cloudflare.md`).
