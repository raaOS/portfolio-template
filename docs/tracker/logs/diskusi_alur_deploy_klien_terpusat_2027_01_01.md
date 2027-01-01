# Diskusi: alur deploy klien belum terpusat

- **Tanggal:** 2027-01-01
- **Status:** Diskusi saja. Kode tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner merasa alur deploy klien tidak central, tidak ada progress langkah demi langkah, dan izin token klien tidak jelas. Tanya apakah proyek bisa otomatis tanpa owner.

## Fakta yang dicek sesi ini

- Kasir dan bengkel terpisah. `activateOrder()` hanya menandai lunas. Panel menulis "Menunggu deploy lewat portal". Tiket Telegram hanya pengingat 6 langkah (`orderService.ts`).
- Portal `localhost:4567` punya 6 langkah SSE saat tombol proses ditekan: verifikasi, D1, R2, skema, arsip, build/deploy, plus log. Itu hanya potongan tengah. Alias, daftar akun Cloudflare, buat token, serah terima, dan finalisasi R2 ada di luar portal.
- `/api/verify` hanya cek token hidup + Account ID cocok. Izin D1/R2/Workers/KV baru ketahuan gagal di langkah berikutnya.
- Panduan portal menyuruh template **Edit Cloudflare Workers**. Dokumen resmi Cloudflare (dicek 2027-01-01) template itu **tidak** memuat D1 Edit. Kode butuh D1 Edit, Workers Scripts Edit, Workers R2 Storage Edit, Workers KV Storage Edit, Account Settings Read.
- KV gagal tidak menghentikan deploy (`ensureClientKvNamespaces` lanjut tanpa KV). Situs bisa online dengan cache ISR lemah.
- GitHub Actions `pengelola-klien.yml` belum pernah jalan dan belum siap (satu token untuk semua klien, D1 owner tidak terkirim). Panduan HP masih menulis token diketik di form dan deferred R2 tidak didukung — keduanya usang.
- Model terkunci: 1 klien = 1 akun Cloudflare. Owner yang daftar akun. Klien hanya aktivasi R2. Kartu owner dilarang di akun klien.

## Jawaban

Otomatis penuh tanpa owner belum mungkin. Yang bisa: satu papan kerja owner, progress seluruh alur, lalu mesin yang hidup men-deploy setelah order `activated` dan token klien tersimpan.

Owner tetap wajib: cek mutasi, daftar akun Cloudflare (CAPTCHA), tempel token, serah terima, klik Selesaikan Setup setelah klien aktivasi R2.

## Tidak dikerjakan

Tidak ada perubahan kode, copy, atau alur. Order tes `ORD-20261226-92AFAF` tidak disentuh.
