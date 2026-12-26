# Analisis: QRIS otomatis tanpa payment gateway berbayar

- **Tanggal:** 2026-12-25
- **Jenis:** analisis, tanpa ubah kode
- **Pemicu:** owner ingin konfirmasi bayar otomatis, menolak payment gateway berbayar

## Diagnosis kode sekarang

- QRIS dinamis + kode unik sudah ada. Kode unik adalah kunci pencocokan jika nanti ada sinyal uang masuk.
- Sumber kebenaran tetap mutasi asli (`docs/operations/GLADI_RESIK_KLIEN_PERDANA.md` §9b). Bukti unggahan bisa dipalsukan.
- `activateOrder()` menandai order aktif dan mengirim tiket kerja. Deploy situs tetap lewat portal owner.

## Cara yang ada di pasar (dicek 2026-12-25)

Bank/e-wallet merchant tidak mengirim webhook resmi gratis ke Worker kustom.

Yang beredar tanpa gateway:

1. **Pembaca notifikasi Android.** HP yang menerima notifikasi merchant (GoPay Merchant, DANA Bisnis, BCA, dll.) meneruskan nominal ke webhook. Contoh: APIQris, Qrista, QRIS Hook, QRISTrack. Syarat: HP nyala, izin notifikasi, format notifikasi bisa berubah.
2. **Pembaca mutasi tidak resmi.** Login/token akun merchant, polling server. Contoh: DetekPay. Mereka sendiri menulis integrasi bukan jalur resmi provider, risiko akun dibatasi. Ada biaya langganan.
3. **API bank resmi.** BCA punya API mutasi, tetapi lewat pengajuan kerja sama / IT Gateway, bukan sakelar gratis di Worker.

MDR QRIS tetap mengikuti penyedia QRIS merchant. BI (siaran pers 17 Agu 2026, berlaku 1 Okt 2026): UMI 0% sampai Rp500.000; kategori lain 0% sampai Rp100.000. Harga template Rp199.000 bisa kena MDR tergantung kategori merchant. Listener tidak menghapus MDR itu.

## Rekomendasi

Bisa otomatis tanpa gateway berbayar, dengan syarat sinyalnya notifikasi/mutasi merchant, dicocokkan ke nominal unik.

Untuk produk ini, tahap aman: deteksi otomatis → Telegram "nominal cocok" → owner tetap 1 tap aktifkan. Jangan auto-deploy. Jangan auto-aktifkan hanya dari bukti unggahan.

Full auto-lunas mungkin, tetapi HP mati / notifikasi telat / salah cocok = order salah status. Aktivasi situs tetap kerja owner.

## Keputusan owner

1. Cukup deteksi otomatis + owner tetap aktifkan, atau langsung tandai lunas?
2. QRIS merchant yang dipakai sekarang dari aplikasi apa (GoPay, DANA, BCA, dll.)?
3. Ada HP Android yang bisa nyala khusus penerima notifikasi?
