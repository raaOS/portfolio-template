# Analisis celah alur bisnis, pembayaran, pesanan, deploy

- **Tanggal:** 2026-12-31
- **Status:** Analisis baca-saja. Kode tidak diubah. Perbaikan menunggu izin owner.
- **Pemicu:** owner minta analisa kesalahan logic, celah bobol, dan celah dibohongi pada alur bisnis / pembayaran / pesanan / deploy.
- **Lingkup kode:** working tree lokal 1.6.44. Produksi dicek terpisah: `/api/health` = 1.6.40, halaman `/checkout` tanpa widget Turnstile.

## Kesimpulan

Tidak ada jalur publik yang mengaktifkan order atau menulis entitlement klien tanpa sesi owner. Harga, diskon, dan kode unik dihitung server. Deteksi QRIS tidak auto-aktivasi. Aktivasi menolak order tes.

Celah yang tersisa ada di tiga tempat: gerbang deploy belum menolak slug yang belum lunas; Turnstile produksi tidak tampil; owner masih bisa tertipu bukti/QRIS palsu karena aktivasi tetap manual.

## Temuan

### 🔴 Deploy slug yang belum lunas diperlakukan seperti demo

- **Lokasi:** `scripts/onboarding/notify-online.ts:110-160`, `scripts/onboarding/server.ts:571-612`, `scripts/onboarding/cloud-manager.ts:337-377`, `scripts/onboarding/server.ts:1078`, `scripts/onboarding/notify-online.ts:70-81`
- **Skenario:** pembeli checkout slug `budi`. Order masih `pending_payment` atau `waiting_verification`. Owner buka portal, slug itu muncul di dropdown, lalu provision. `listPurchasedTemplates` hanya membaca order `activated`, jadi hasilnya `[]`. Kode menganggap “tidak ada order” lalu grant template form (`granted_by='onboarding'`). Situs klien bisa hidup sebelum uang masuk.
- **Dampak:** situs terkirim tanpa pelunasan. Query D1 owner yang gagal juga mengembalikan `[]`, jadi error jaringan terlihat sama dengan deploy demo.
- **Akar:** gerbang entitlement membedakan lunas vs tidak ada order, tetapi tidak menolak order yang ada dan belum `activated`.
- **Usulan:** tolak provision jika slug punya order hidup yang belum `activated`. `listPurchasedTemplates` gagal query harus melempar error, bukan `[]`.
- **Butuh izin owner?** ya

### 🟠 Turnstile checkout produksi tidak aktif di halaman

- **Lokasi:** `src/lib/security/checkoutAntiSpam.ts:94-115`, `src/app/checkout/CheckoutForm.tsx:18`, `src/app/api/billing/checkout/route.ts:131-138`
- **Skenario:** buka `https://makeitbetter.my.id/checkout`. Snapshot + screenshot 2026-12-31: form tampil, widget Turnstile tidak ada. Bundle klien masih membaca `NEXT_PUBLIC_TURNSTILE_SITE_KEY` dari env runtime, tanpa site key tertanam. Jika `TURNSTILE_SECRET_KEY` Worker juga kosong, `verifyTurnstileToken` lolos (`ok: true`). Lokal `.env.local` juga tidak berisi kedua kunci Turnstile.
- **Dampak:** bot bisa membuat order sampai batas rate-limit IP/email/WA, mengunci slug dan kolam kode unik. Aktivasi tetap butuh owner.
- **Akar:** Turnstile fail-open saat secret kosong; site key produksi tidak terpasang di halaman live 1.6.40.
- **Usulan:** pasang site key + secret di storefront produksi, lalu fail-closed jika salah satu kosong.
- **Butuh izin owner?** ya (env/deploy)
- **Belum dicek:** daftar secret Worker produksi (tidak di-list). Secret kosong disimpulkan dari widget yang tidak tampil + checkout yang tetap bisa dipakai; secret terpasang tanpa site key akan membuat pembeli gagal kirim form.

### 🟠 Bukti palsu atau notifikasi QRIS palsu bisa masuk antrean verifikasi

- **Lokasi:** `src/lib/services/orderService.ts:1574-1676`, `src/lib/services/qrisDetectService.ts:98-246`, `src/lib/services/orderService.ts:1963-1975`
- **Skenario:** pembeli unggah gambar acak dengan token order → status `waiting_verification`. Atau pemegang `QRIS_DETECT_SECRET` kirim teks `com.shopeepay.merchant.id` + nominal order → `qris_detected_at` terisi. Owner melihat antrean/Telegram lalu menekan aktivasi tanpa cek mutasi.
- **Dampak:** situs aktif tanpa uang, jika owner percaya bukti/deteksi sebagai pelunasan. Kode sendiri tidak auto-aktivasi. Telegram sudah menulis “cek mutasi dulu”.
- **Akar:** sistem semi-otomatis; bukti visual dan notifikasi HP bukan settlement bank.
- **Usulan:** pertahankan aktivasi manual; SOP cek mutasi tetap wajib. Secret QRIS hanya di HP owner.
- **Butuh izin owner?** tidak untuk SOP; ya jika ingin auto-aktivasi

### 🟠 Batal lalu buka kembali mempertahankan `qris_detected_at`

- **Lokasi:** `src/lib/services/orderService.ts:2203-2211`, `src/lib/services/orderService.ts:2463-2471`, `src/lib/services/orderService.ts:1969-1971`
- **Skenario:** QRIS terdeteksi, owner batalkan, lalu buka kembali. `cancelOrder`/`reopenOrder` tidak mengosongkan `qris_detected_at`. Order kembali `waiting_verification` dan lolos kunci aktivasi tanpa bukti baru.
- **Dampak:** owner-only. Bisa mengaktifkan order yang deteksinya sudah usang, tanpa unggah ulang.
- **Usulan:** kosongkan `qris_detected_at` saat batal, atau wajibkan deteksi/bukti baru setelah reopen.
- **Butuh izin owner?** ya

### 🟠 Auto-cancel 7 hari selalu menandai refund

- **Lokasi:** `src/lib/services/orderService.ts:168-176`
- **Skenario:** pembeli unggah bukti palsu, owner tidak sempat batalkan. Setelah 7 hari order `canceled` dengan `refund_required = 1`.
- **Dampak:** antrean refund berisi order yang mungkin tidak pernah dibayar. Risiko transfer balik salah jika owner tidak cek mutasi.
- **Usulan:** `refund_required` hanya jika mutasi/QRIS pernah cocok, atau owner konfirmasi uang masuk.
- **Butuh izin owner?** ya

### 🟡 Anti-spam checkout masih bisa dilewati sebagian

- **Lokasi:** `src/lib/security/checkoutAntiSpam.ts:76-90`, `src/middleware/csrf.ts:24-47`, `src/app/api/billing/checkout/route.ts:74-87`
- **Skenario:** bot kirim POST tanpa `formElapsedMs`. Request tanpa header Origin/Referer tetap lolos same-origin check.
- **Dampak:** pelengkap temuan Turnstile. Rate-limit 5/menit/IP dan maks. 2 order aktif per email/WA tetap berlaku.
- **Butuh izin owner?** ya jika diubah

### 🟡 Aktivasi telat kupon kuota penuh tetap jalan

- **Lokasi:** `src/lib/services/orderService.ts:2025-2038`
- **Skenario:** order expired berkupon, kuota sudah habis, owner `allowExpired`. Reserve ulang gagal hanya `console.warn`, aktivasi lanjut.
- **Dampak:** pembukuan kupon bisa undercount. Nominal order tidak berubah.
- **Butuh izin owner?** ya

### 🟡 Token order di URL + `payment_proof_url` ke pembeli bertoken

- **Lokasi:** `src/app/api/billing/checkout/route.ts:286-292`, `src/app/api/billing/orders/[orderId]/route.ts:21-27`, `next.config.mjs:172-175`
- **Skenario:** tautan `/orders/ORD-...?token=` bocor dari riwayat/chat. Token 32 byte, hash SHA-256, umur 90 hari. `maskPII` masih meneruskan `payment_proof_url` ke pemegang token. File R2 `orders/` ditolak proxy publik; baca bukti lewat `/api/billing/orders/[orderId]/proof` yang cek token/admin.
- **Dampak:** pemegang tautan bisa melihat status order dan bukti. Referrer-Policy `strict-origin-when-cross-origin` membatasi bocor lintas situs.
- **Butuh izin owner?** tidak mendesak

### 🟡 Portal loopback menampilkan `wizardUrl` tanpa vault

- **Lokasi:** `scripts/onboarding/server.ts:1243-1252`, `scripts/onboarding/portal-clients.ts:221`, `scripts/onboarding/server.ts:2557`
- **Skenario:** proses lokal memanggil `GET /api/clients` di `127.0.0.1`. Respons memuat link `?onboard=<token>` untuk klien R2 pending. Password admin tidak ikut. Origin asing ditolak; bind hanya loopback.
- **Dampak:** malware di PC owner bisa membaca token wizard. Bukan celah internet.
- **Butuh izin owner?** ya jika vault diperluas ke daftar klien

### ⚪ Jalur owner yang memang disengaja

- `allowExpired` hanya dari panel owner (`src/app/api/admin/orders/route.ts:174-178`); Telegram `activateOrder(orderId)` tanpa flag itu.
- `--force` di `scripts/cloudflare/set-client-template.ts:186-211` mengaktifkan template tanpa entitlement; darurat owner.
- Grant onboarding tanpa order sama sekali tetap jalur demo/manual yang tertulis di `docs/operations/template-purchase-flow.md`.

## Yang sudah tertutup

- Checkout publik tidak menerima `amount` dari klien (`src/app/api/billing/checkout/route.ts:251-261`).
- Total bayar minimal Rp1.000; kupon 100% tidak membuat gratis (`src/lib/services/checkoutPricing.ts:375-381`).
- Unique index nominal + slug untuk status aktif (`src/lib/d1-schema.ts:240-241`).
- Aktivasi: `waiting_verification` + (bukti atau `qris_detected_at`), order tes ditolak (`src/lib/services/orderService.ts:1884-1975`).
- QRIS detect: owner mode + secret timing-safe; tidak aktivasi (`src/app/api/billing/qris-detect/route.ts:21-42`).
- Telegram webhook: secret + chat admin + konfirmasi dua langkah (`src/app/api/telegram/webhook/route.ts:139-180`).
- Storefront-only 404 di Worker klien; `deployClient()` memaksa `OWNER_MODE=false` dan membuang `STOREFRONT`.
- Ganti template klien fail-closed ke entitlement (`src/app/api/admin/site-template/route.ts:147-166`).
- `/setup` mati di deployment managed/owner/storefront.

## Verifikasi

- Baca kode jalur checkout, order, QRIS, aktivasi, entitlement, provision, CSRF, R2 bukti.
- Produksi: health 1.6.40; `/checkout` 200; screenshot tanpa widget Turnstile.
- Tidak POST checkout produksi. Order tes `ORD-20261226-92AFAF` tidak disentuh.
- Tidak commit, tidak deploy.
