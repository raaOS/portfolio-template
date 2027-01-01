# Diskusi: deploy otomatis saat owner klik verifikasi

- **Tanggal:** 2026-12-31
- **Status:** Diskusi saja. Kode tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner minta solusi agar deploy situs pembeli jalan otomatis saat klik verifikasi.

## Fakta kode yang dipakai

- Tombol panel **Aktifkan** (`OrdersPanel.tsx`) dan tombol Telegram memanggil `activateOrder()`. Hasilnya hanya `status = 'activated'` + email "website sedang disiapkan" + tiket Telegram. Pesan sukses: "Menunggu deploy lewat portal".
- `activated` sengaja bukan online. Alamat asli ditulis portal ke `orders.site_url` + `provisioned_at` setelah `deployClient()` sukses.
- Deploy klien hanya lewat portal lokal `PENGELOLA_KLIEN.bat` (`POST /api/provision` → `provisionClient` + `deployClient`). Worker produksi tidak memegang Account ID/token klien dan tidak boleh memakai D1 owner di Worker klien.
- Form portal wajib Account ID + API Token akun Cloudflare klien. Pendaftaran akun itu tetap manual (Turnstile/CAPTCHA). Alias email bisa otomatis jika `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` ada.
- Provision menolak slug yang order-nya belum `activated`. Urutan terkunci: cek mutasi → aktifkan → deploy.
- Portal mengunci satu proses build/deploy (`deployInProgress`). Build memakan beberapa menit.
- R2 tetap deferred: situs bisa online tanpa media; klien aktivasi R2 sendiri.

## Diagnosis

Klik verifikasi hari ini hanya membuka gerbang kasir. Bengkel (akun Cloudflare + provision + build) masih dikerjakan tangan. Worker produksi tidak bisa men-deploy akun klien. Jadi "otomatis penuh dari tombol Aktifkan di website" tidak mungkin tanpa mengubah model 1 klien = 1 akun Cloudflare, atau tanpa portal lokal yang sedang hidup.

Yang bisa diotomasi: setelah order `activated`, jika kredensial klien sudah ada di arsip, portal yang sedang jalan mengambil antrean itu, provision, deploy, catat `site_url`, kirim email online.

Yang tetap manual: cek mutasi, daftar akun Cloudflare + tempel token (sekali per klien), serah terima kredensial, aktivasi R2 oleh klien.

## Rekomendasi

Opsi yang disarankan: **siapkan akun Cloudflare dulu, baru klik Aktifkan; portal yang hidup men-deploy sendiri.**

Alur:
1. Order masuk `waiting_verification`.
2. Owner cek mutasi.
3. Owner daftar akun Cloudflare klien + simpan Account ID/token ke portal/arsip (langkah yang memang sudah wajib).
4. Owner klik Aktifkan (panel atau Telegram).
5. Portal polling order `activated` tanpa `provisioned_at`. Jika arsip slug itu sudah punya kredensial, antre provision+deploy. Jika belum, Telegram: "aktif, tempel token, deploy menunggu".
6. Selesai: `site_url` tercatat, email online terkirim. Owner kirim akses login.

Jangan auto-aktivasi dari deteksi QRIS. Jangan deploy dari Worker produksi. Jangan taruh token klien di D1 owner.

## Tidak dikerjakan

Tidak ada perubahan kode, copy, atau alur. Order tes `ORD-20261226-92AFAF` tidak disentuh.
