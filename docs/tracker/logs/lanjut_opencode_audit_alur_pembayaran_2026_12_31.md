# Lanjut sesi OpenCode + audit alur pembayaran

- **Tanggal:** 2026-12-31
- **Status:** Dokumentasi script alias dilengkapi. Logika pembayaran tidak diubah. Perbaikan bug menunggu izin owner.
- **Pemicu:** owner minta lanjut kerja OpenCode yang terputus karena token habis, cek bug tersembunyi, dan nilai apakah alur pembayaran aman.

## Yang dilanjutkan

Sesi OpenCode (`alur-pembayaran.md`) terputus setelah script alias lulus tes, sebelum changelog/tracker diselaraskan. Script, tes, `package.json`, `.env.example`, dan SOP operasi sudah ada di working tree.

Yang dilengkapi sesi ini: `CHANGELOG.md` 1.6.43, log alias, index, handoff.

## Alur pembayaran (kode lokal, belum deploy)

Alur inti aman untuk uang: harga/diskon dihitung server, deteksi QRIS tidak auto-aktivasi, aktivasi hanya dari `waiting_verification` plus bukti atau `qris_detected_at`, order tes ditolak, endpoint deteksi owner-only + secret.

Temuan yang belum diperbaiki (butuh izin owner karena mengubah copy/logika yang sudah ada):

1. Banner order kedaluwarsa masih menulis "24 jam" padahal batas bayar server 4 jam (`src/app/orders/[orderId]/page.tsx:792`).
2. Email "pembayaran sedang dicek" hanya dikirim saat deteksi QRIS, tidak saat pembeli hanya unggah bukti (`uploadPaymentProof`).
3. Notifikasi QRIS kedua dengan nominal sama saat order sudah `waiting_verification` masih `matched` dan mengirim Telegram lagi; status order tidak auto-aktif.
4. Script alias hanya membaca 100 routing rules pertama.

Tidak ada temuan yang memungkinkan aktivasi gratis atau bypass auth tanpa bocornya secret.

## Verifikasi

- `npx tsc --noEmit` — 0 error.
- eslint file `src` pembayaran/notifikasi — bersih.
- Tes terkait 5 file / 99 tes PASS.
- `npm test` — 2026/2027 PASS (1 gagal lama `spiral-hero.test.tsx`).
- Token Email Routing belum ada di `.env.local`. Alias live belum dibuat.
- Produksi tidak di-deploy. Order tes `ORD-20261226-92AFAF` tidak disentuh.
