# Panduan Anti-Spam Checkout: Cloudflare Turnstile, Bot Fight Mode & WAF (`makeitbetter.my.id`)

Dokumen ini melengkapi proteksi anti-spam di kode (`v1.6.8`) dengan pengaturan sisi Cloudflare Dashboard untuk storefront produksi **`makeitbetter.my.id`** (jangan ubah zona uji `makeitbatter.my.id` bila tidak diperlukan).

---

## 1. Aktifkan Cloudflare Turnstile (Gratis)

1. Buka **Cloudflare Dashboard** (akun utama owner) → menu kiri **Turnstile** → klik **Add widget**.
2. Isi pengaturan:
   - **Widget name:** `Make it Better Checkout`
   - **Hostnames:** tambahkan `makeitbetter.my.id` (dan `localhost` bila ingin menguji lokal).
   - **Widget Mode:** pilih **Managed** (otomatis tidak mengganggu pembeli asli, hanya menantang trafik mencurigakan).
3. Klik **Create** → salin **Site Key** dan **Secret Key**.
4. Pasang di environment storefront owner:
   - Tambahkan `NEXT_PUBLIC_TURNSTILE_SITE_KEY="<Site Key>"` pada build environment (`.env.local` saat build deploy storefront owner — pastikan tidak masuk ke `arsip-klien/*`).
   - Tanam secret server-side ke Worker storefront via Wrangler CLI:
     ```bash
     npx wrangler secret put TURNSTILE_SECRET_KEY
     ```
   - Deploy ulang storefront agar `NEXT_PUBLIC_TURNSTILE_SITE_KEY` masuk ke bundle `/checkout`.

> **Catatan keamanan:** selama `TURNSTILE_SECRET_KEY` terpasang di Worker, `POST /api/billing/checkout` otomatis menolak semua request tanpa token Turnstile valid (`action: "checkout"`, fail-closed).

---

## 2. Aktifkan Bot Fight Mode (Gratis)

1. Buka **Cloudflare Dashboard** → pilih zona **`makeitbetter.my.id`**.
2. Menu **Security** → **Bots**.
3. Nyalakan **Bot Fight Mode** = **ON**.
   - Memblokir trafik bot otomatis yang dikenal sebelum mencapai Cloudflare Workers (menghemat kuota Worker & D1).

---

## 3. Pasang WAF Rate Limiting Rule untuk `/api/billing/checkout` (Gratis — 1 Rule)

1. Di zona **`makeitbetter.my.id`**, buka **Security** → **WAF** → tab **Rate limiting rules** → **Create rule**.
2. Isi konfigurasi:
   - **Rule name:** `Limit Checkout Spam`
   - **When incoming requests match:**
     - `URI Path` **equals** `/api/billing/checkout` **AND** `Request Method` **equals** `POST`
   - **Rate:** `5` requests per `10 seconds` (atau `10` requests per `1 minute`, sesuai paket Free Cloudflare)
   - **With the same characteristics:** `IP`
   - **Choose action:** **Block** (durasi `10 seconds` / `1 minute` sesuai batas paket Free)
3. Klik **Deploy**.

---

## Ringkasan Lapisan Proteksi yang Aktif Bersamaan

| Lapis | Lokasi | Fungsi |
|---|---|---|
| Bot Fight Mode + WAF Rate Limit | Cloudflare Edge | Menahan banjir bot sebelum masuk Worker |
| Cloudflare Turnstile (`Managed`) | `/checkout` + `/api/billing/checkout` | Memastikan pengirim adalah browser manusia nyata |
| Honeypot + Min Fill Time (`2 dtk`) | `CheckoutForm` + `checkoutAntiSpam.ts` | Menolak script isi-langsung tanpa biaya D1 |
| Rate Limit IP + Email + WhatsApp | `checkout/route.ts` | Maks 5/menit IP; 5 sukses/jam per Email & per WA |
| Batas Pending Aktif (maks `2`) + Expire `12 jam` | `checkout/route.ts` + `orderService.ts` | Mencegah penimbunan slug, kode unik QRIS, & kupon |
| Telegram tunda ke konfirmasi bayar | `orderService.ts` | Telegram hanya berbunyi saat pembeli mengunggah bukti bayar |
