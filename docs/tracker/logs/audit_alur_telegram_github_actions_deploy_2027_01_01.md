# Audit alur Telegram + GitHub Actions untuk deploy klien

- **Tanggal:** 2027-01-01
- **Status:** Audit desain baca-saja. Kode tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner setuju arah alur Telegram, meminta cek cacat logika, kemudahan bagi owner, dan detail kecil yang terlewat.

## Cacat logika yang ditemukan

1. **🔴 Arsip `config.env` hilang di runner GitHub Actions.** Runner sementara. Tanpa arsip persisten, portal lokal tidak punya data klien; Selesaikan Setup (Deferred R2), update template, custom domain, jual template tambahan, dan reset password putus; re-deploy menghasilkan `JWT_SECRET`/`PASSWORD_SALT` baru (`cloud-manager.ts:546-547`, `client-deploy.ts:165-171`).
2. **🔴 Limit 100 repository secrets GitHub + aturan nama secret.** GitHub Docs membatasi 100 repo secrets. Target 50-100 klien akan mentok ~85-90 klien. Nama secret hanya `[A-Z0-9_]`, menolak `-` (slug) dan angka di depan. Tulis secret dari Worker juga butuh enkripsi libsodium sealed box (`crypto_box_seal`).
3. **🔴 Password admin & token wizard di URL `wa.me` tombol Telegram.** Menyimpan password/token di inline button `url` mengekspos rahasia di server Telegram, riwayat chat, dan URL browser, serta rawan terpotong. Password akun Cloudflare klien (untuk wizard R2) juga tidak diketahui bot.
4. **🟠 Tautan sekali pakai di in-app browser Telegram.** Tidak berbagi cookie login Chrome; token tetap lewat Worker produksi di memori saat POST.
5. **🟠 State bot Telegram hanya 1 slot global.** `telegram_admin_state` di `src/lib/telegram/adminCommands.ts:49-128` akan saling menimpa jika 2 order diproses bersamaan atau owner buka menu lain. Batas `callback_data` 64 byte.
6. **🟠 Callback progress & job macet.** Actions tidak otomatis melapor ke Telegram; crash sebelum step callback membuat pesan nyangkut. Pesan Telegram tidak bisa diedit setelah 48 jam.
7. **🟠 Actions deploy `origin/main`, bukan laptop.** Repo lokal masih 4 commit di depan `origin/main` + perubahan belum commit.

## Perbaikan UX & detail kecil

- Satukan Account ID + API Token + cek 5 izin (D1, Workers, R2 terima 10042, KV, Account Settings) di satu halaman form sekali pakai.
- `CLOUDFLARE_EMAIL_ROUTING_API_TOKEN` belum ada di `.env.local`/produksi → perlu fallback manual.
- Cek ulang status order `activated` + kunci anti-dobel-deploy; baca template dari `order_items`; sadari OTP login Cloudflare klien untuk R2 masuk ke Gmail owner; bedakan email alias CF vs email login `/workspace`.

## Opsi penutup

- **Opsi A:** Telegram + GitHub Actions + vault arsip terenkripsi di R2 privat owner (1 master key, tidak mentok 100 secret).
- **Opsi B:** Telegram + portal/worker di VPS kecil / mesin selalu nyala yang memegang `arsip-klien/` asli (paling sederhana, semua fitur portal langsung hidup).

## Tidak dikerjakan

Tidak ada perubahan kode. Order tes `ORD-20261226-92AFAF` tidak disentuh.
