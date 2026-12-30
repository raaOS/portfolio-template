# Analisis layout struk pembayaran per tahap

- **Tanggal:** 2026-12-27 00.55
- **Izin owner:** jangan code dulu; minta masukan layout UI/UX pembayaran

## Yang dibaca

- Mock Gemini: `C:\Users\USER\Downloads\receipt_portfolio_os.html` plus Canvas di tautan share.
- Struk live: `src/app/orders/[orderId]/page.tsx` — printer sudah ada, status masih satu kertas panjang.

## Kesimpulan

- Ide owner benar: tiap tahap struk keluar lagi, supaya tidak monoton.
- Mock Gemini tidak boleh dipasang mentah: 3 tab simulasi, sukses diklaim situs online, batal tanpa refund, QR palsu.
- Tahap nyata lebih dari 3: menunggu bayar, terdeteksi, terverifikasi belum online, online, batal+refund, refund selesai.
- Owner pilih opsi 3. Cetak ulang hanya saat tahap berubah.
- Stepper pembeli: 4 langkah di jalur bayar. Refund bukan langkah 5–6 di garis yang sama.
- Belum diubah kode.
