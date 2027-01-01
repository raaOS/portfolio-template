# Batas bayar 12 jam + selaras notifikasi order

- **Tanggal:** 2026-12-31
- **Status:** Implementasi selesai lokal. Belum commit/deploy.
- **Keputusan owner:** batas bayar order belum dibayar = **12 jam**. Perbaiki temuan audit pembayaran, selaraskan kode dan dokumen hidup supaya tidak ada lagi 4 jam atau 24 jam untuk batas bayar.

## Yang dikunci

- Satu sumber: `src/lib/billing/pendingPaymentExpiry.ts`
  - `PENDING_PAYMENT_EXPIRY_HOURS = 12`
  - `UNIQUE_POOL_RELEASE_AGE_HOURS = 6` (setengah jendela, rasio sama dengan 4/2 jam sebelumnya)
- Server (`orderService`), email kedaluwarsa, dan banner halaman order memakai konstanta itu.
- Tidak diubah: janji online 1×24 jam kerja, auto-cancel verifikasi 7 hari, jendela late-payment 24 jam, blokir rate-limit 24 jam, RPO/monitoring 24 jam.
- Log/CHANGELOG/ARSIP lama tetap historis.

## Perbaikan lain

- Email "pembayaran sedang dicek" terkirim saat unggah bukti pertama, kecuali QRIS sudah mengabari.
- Deteksi QRIS ulang tidak spam Telegram jika `qris_detected_at` sudah terisi.
- Refund pertama diklaim atomik di SQL agar email tidak dobel saat request bersamaan.
- Tombol Telegram Buka Kembali Order jadi dua langkah.
- Script alias email membaca semua halaman destination dan routing rules Cloudflare.

## Dokumen hidup yang diselaraskan

- `docs/release/SALES_PRICING.md`
- `docs/operations/support-playbook.md`
- `docs/operations/support-response-templates.md`
- `docs/operations/checkout-anti-spam-cloudflare.md`
- `panduan/PANDUAN_UNTUK_KAMU_OWNER.md`

## Bukti

- `npx tsc --noEmit` 0 error
- eslint file `src` tersentuh bersih
- tes terkait 7 file / 115 tes PASS
- `npm test` 2035/2036 PASS; 1 gagal lama/tidak terkait di `spiral-hero.test.tsx` (ekspektasi CSS multiline)
- `/api/health` lokal = 1.6.44
- Browser: `/checkout` tampil normal; `/orders/ORD-TIDAK-ADA?token=invalid` menampilkan "Token akses tidak valid"
- Banner kedaluwarsa 12 jam dicek di tes komponen halaman order. Order kedaluwarsa sungguhan tidak dibuka karena token akses hanya tampil sekali saat order dibuat. Order tes `ORD-20261226-92AFAF` tidak disentuh.

## Belum

- Commit, push, deploy
- Token `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` masih belum ada, alias live belum dibuat
