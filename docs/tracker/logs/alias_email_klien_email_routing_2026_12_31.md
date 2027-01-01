# Alias email klien via Cloudflare Email Routing (tanpa Gmail baru)

- **Tanggal:** 2026-12-31
- **Status:** Implementasi selesai, belum commit/deploy.
- **Keputusan owner:** ganti langkah "buat Gmail klien" menjadi alias email di domain owner `cf-<slug>@makeitbetter.my.id` lewat Cloudflare Email Routing (gratis), diteruskan ke Gmail owner. Pendaftaran akun Cloudflare tetap manual (Turnstile/CAPTCHA), bukan bot. Verifikasi pembayaran dan alur R2 tidak berubah.

## Perubahan

- `scripts/onboarding/public/index.html` — Email Login Klien terisi otomatis dari slug (`cf-<slug>@makeitbetter.my.id`), tetap bisa diedit manual; label, placeholder, hint, dan panduan pendaftaran akun Cloudflare memakai alias + Email Routing.
- `src/lib/services/orderService.ts` + test — tiket kerja Telegram memakai langkah alias Email Routing, bukan Gmail.
- `src/app/kebijakan-privasi/page.tsx`, `src/app/syarat-ketentuan/page.tsx`, `src/app/workspace/desktop/panels/bizMapContent.ts` — copy legal/peta bisnis diselaraskan.
- `AGENTS.md`, `docs/agent-context/00_PRD_PRODUCT.md`, `09_PRODUCT_BOUNDARY_CONTEXT.md`, `10_DOMAIN_INVENTORY.md`, `AGENTS_LENGKAP.md`, `docs/operations/BENGKEL_HANDOFF.md`, `docs/operations/GLADI_RESIK_KLIEN_PERDANA.md`, `docs/release/CLIENT_OPERATIONS.md`, `README.md` — aturan dan SOP onboarding diperbarui.
- `CHANGELOG.md` 1.6.43 + `APP_VERSION` 1.6.43.
- Lanjutan setelah sesi OpenCode terputus: `scripts/cloudflare/create-client-email-alias.ts` + tes, `npm run client:alias`, `.env.example` (`CLOUDFLARE_EMAIL_ROUTING_API_TOKEN`). Script idempoten; tidak membuat destination baru; tidak menyentuh catch-all.

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- `npx eslint` file `src` pembayaran/notifikasi — bersih.
- `npx vitest run scripts/cloudflare/create-client-email-alias.test.ts src/lib/services/buyerNotificationService.test.ts src/lib/services/orderService.test.ts src/lib/services/qrisDetectService.test.ts src/app/api/billing/qris-detect/route.test.ts` — 5 file / 99 tes PASS.
- `npm run client:alias -- --help` — jalan.
- `npm test` — 2026/2027 PASS (1 gagal lama di `spiral-hero.test.tsx`, ekspektasi CSS multiline, file tidak disentuh tugas ini).
- `.env.local` belum berisi `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN`, jadi pembuatan alias live belum diuji.
- Belum uji UI portal di browser, belum deploy.

## Tindakan owner

- Email Routing di zona `makeitbetter.my.id` sudah aktif (MX Cloudflare). Destination Gmail owner sudah Verified menurut sesi OpenCode sebelumnya.
- Buat API token Email Routing, simpan di `.env.local` sebagai `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN`. Jangan tempel token di chat.
- Per klien: `npm run client:alias -- <slug>` atau buat custom address manual `cf-<slug>@makeitbetter.my.id` -> Gmail owner (jangan catch-all terbuka), daftarkan akun Cloudflare klien memakai alias itu, buat API Token, lalu lanjut portal seperti biasa.
- Tidak ada gateway WhatsApp.
