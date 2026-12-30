# Analisis: apakah QRIS dinamis bisa jadi realtime

- **Tanggal:** 2026-12-25
- **Jenis:** analisis, tanpa ubah kode
- **Pemicu:** owner bingung apakah QRIS dinamis bisa realtime, karena sebelumnya masih semi-realtime

## Diagnosis

Dua hal yang sering tertukar:

1. **QRIS dinamis** = sistem menyisipkan nominal order ke payload QR merchant. Sudah ada. `convertStaticQRISToDynamic()` di `src/lib/billing/qris.ts`; endpoint `GET /api/billing/orders/[orderId]/qris`. QR dibuat lokal, tanpa API bank.
2. **Konfirmasi bayar realtime** = sistem tahu uang sudah masuk tanpa owner cek mutasi. **Belum ada.** Tidak ada payment gateway, tidak ada webhook bank.

Alur sekarang (semi-otomatis / semi-realtime di sisi tampilan saja):

- Order dibuat dengan kode unik nominal (`qrisUniqueAmountEnabled`, offset sampai 999).
- Pembeli scan QR, bayar, unggah bukti.
- Status jadi `waiting_verification`. Telegram minta owner cek mutasi dulu.
- Owner tekan Verifikasi & Aktifkan (Telegram dua langkah, atau panel).
- Halaman order pembeli polling tiap 10 detik, jadi status baru terlihat cepat **setelah** owner mengaktifkan.

Bukti dokumen: `docs/release/SALES_PRICING.md` ("tidak ada payment gateway otomatis"); `docs/tracker/logs/sprint_67_dynamic_qris_manual_verification.md`; keputusan 2026-10-12 di `docs/tracker/logs/alur_order_chat_first_v1_3_40_2026_10_12.md` (gateway ditunda).

## Kesimpulan

QRIS dinamis **tidak bisa** dijadikan konfirmasi realtime hanya dengan menyalakan sakelar yang ada. Uang masuk ke rekening/merchant owner; bank tidak mengirim kabar ke Worker.

Realtime konfirmasi bayar hanya mungkin jika ada sumber kabar resmi: payment gateway (Midtrans/Xendit/dll.) dengan webhook.

Bahkan jika bayar terkonfirmasi otomatis, situs klien **belum** online otomatis. Onboarding tetap: akun Gmail/Cloudflare klien, deploy, aktivasi R2.

## Rekomendasi

Pertahankan QRIS dinamis + cek mutasi manual untuk volume sekarang. Gateway baru masuk akal jika owner ingin pembeli melihat "lunas" tanpa unggah bukti, atau volume/VA korporat sudah jadi pemicu.

Jangan auto-aktifkan hanya karena bukti diunggah. Struk bisa dipalsukan.

## Keputusan owner yang masih dibutuhkan

Apa yang dimaksud "realtime": QR sudah berisi nominal (sudah ada), halaman order berubah sendiri setelah bayar, atau situs langsung online setelah bayar.
