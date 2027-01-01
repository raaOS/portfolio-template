# Notifikasi status order ke pembeli (email Resend)

- **Tanggal:** 2026-12-31
- **Status:** Implementasi selesai, belum commit/deploy.
- **Keputusan owner:** lanjut notifikasi pembeli via email Resend setelah analisis `analisis_shopee_tagih_via_link_vs_qris_dinamis_2026_12_31.md`; WhatsApp otomatis (Fonnte) dibatalkan karena risiko banned dan sudah ada tautan `wa.me` manual. Alur verifikasi pembayaran tidak berubah: deteksi QRIS tetap hanya menandai `waiting_verification`, aktivasi tetap manual owner.

## Perubahan

- Baru: `src/lib/services/buyerNotificationService.ts` — transport email (Resend), template pesan Indonesia, best-effort tanpa melempar, skip order tes `is_test = 1`.
- `src/lib/services/qrisDetectService.ts` — saat transisi `pending_payment` → `waiting_verification` mengirim notifikasi email pembeli satu kali; order yang sudah `waiting_verification` tidak dikirimi ulang.
- `src/lib/services/orderService.ts` — email baru untuk batal manual tanpa jejak bayar, reopen, dan refund dicatat (hanya saat `refunded_at` pertama kali terisi). Email lama untuk aktivasi, kedaluwarsa, batal otomatis 7 hari, batal dengan refund, dan website online tetap dipakai.
- `CHANGELOG.md` 1.6.42 dan `APP_VERSION` 1.6.42.

## Event dan kanal

| Event | Email |
|---|---|
| Deteksi QRIS (`waiting_verification`) | Baru (Resend) |
| Pembayaran terverifikasi (`activated`) | Email lama |
| Batal manual tanpa jejak bayar | Baru (Resend) |
| Batal manual dengan jejak bayar / refund pending | Email lama |
| Batal otomatis 7 hari | Email lama |
| Kedaluwarsa | Email lama |
| Dibuka kembali (`reopened`) | Baru (Resend) |
| Refund dicatat (pertama kali) | Baru (Resend) |
| Website online | Email lama portal |

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- `npx eslint` file `src` tersentuh — bersih.
- `npx vitest run src/lib/services/buyerNotificationService.test.ts src/lib/services/orderService.test.ts src/lib/services/qrisDetectService.test.ts scripts/onboarding/notify-online.test.ts` — 4 file / 92 tes PASS.
- `npm test` — 2011/2012 PASS (1 gagal lama di `spiral-hero.test.tsx`, ekspektasi CSS multiline, file tidak disentuh tugas ini).
- Belum diuji kirim nyata ke email pembeli (Resend sudah ada di `.env.local`).

## Catatan

- Tidak ada env atau gateway WhatsApp baru; kontak WhatsApp tetap manual lewat `wa.me`.
- Order tes `ORD-20261226-92AFAF` tetap `waiting_verification`; tidak disentuh.
