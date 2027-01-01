# Diskusi: gabung Telegram dan Cloudflare ke QRIS Detect

- **Tanggal:** 2026-12-31
- **Status:** Diskusi risiko. Kode tidak diubah.
- **Pemicu:** owner tidak mau bolak-balik aplikasi. Tanya apakah kerja bot Telegram bisa dipindah atau digabung ke QRIS Detect, dan apakah akun Cloudflare bisa dibuat dari dalam aplikasi itu.

## Fakta

- QRIS Detect hanya POST notifikasi dengan `x-qris-detect-secret`. Route deteksi tidak mengaktifkan order.
- Bot Telegram owner: webhook `TELEGRAM_BOT_SECRET` + callback hanya dari `TELEGRAM_ADMIN_CHAT_ID`. Aktifkan/batal/buka kembali dua langkah. Menu lain: order pending, omzet, harga & kupon, status website, mode cuti, jeda pembayaran.
- Panel order memakai login admin + CSRF, `requireOwnerMode()`. Secret deteksi HP tidak cukup untuk aktivasi.
- Pendaftaran Cloudflare klien tetap manual karena Turnstile/CAPTCHA. Owner yang daftar, ambil Account ID, buat API Token.
- QRIS Detect belum punya login owner, WebView, atau Custom Tabs.

## Risiko jika bot Telegram dipindah utuh ke APK

- Token bot di HP bisa dibongkar dari APK. Siapa pun yang pegang token bisa aktifkan order, ubah harga, kupon, cuti.
- Secret deteksi jika dinaikkan jadi kunci admin: HP yang sama membaca notifikasi Shopee dan bisa menandai lunas.
- Satu aplikasi jadi titik gagal: pembaca notifikasi mati, kasir ikut mati.
- Menu Telegram yang tidak terkait pembayaran (kupon, cuti, omzet) memperbesar dampak jika HP dicuri.

## Risiko WebView untuk daftar Cloudflare

- Login dan CAPTCHA Cloudflare sering gagal atau ditolak di WebView.
- WebView di aplikasi yang sama dengan secret deteksi bisa membaca halaman jika JavaScript atau cookie salah dikunci. Itu jalur curi password/token.
- Custom Tabs Chrome lebih aman: halaman Cloudflare tetap di browser, QRIS Detect hanya membuka tautan.

## Yang bisa, dengan pagar

- QRIS Detect jadi meja kerja pembayaran: setelah cocok, tampilkan order, pengingat cek mutasi, Aktifkan/Batalkan dua langkah. Auth wajib login owner, terpisah dari secret deteksi.
- Tombol buka Cloudflare / GitHub lewat Custom Tabs, lalu kembali ke QRIS Detect.
- Bot Telegram tetap hidup sebagai cadangan. Jangan ditanam token bot di APK.
- Deploy tetap di GitHub Actions atau portal. Token Cloudflare klien jangan disimpan di QRIS Detect.

## Rekomendasi

Jangan pindahkan seluruh bot Telegram ke QRIS Detect. Jangan daftar Cloudflare di WebView dalam aplikasi.

Boleh nanti, jika owner minta: tab kerja di QRIS Detect untuk order yang cocok + Custom Tabs ke Cloudflare dan GitHub. Aktivasi hanya setelah login owner dan konfirmasi dua langkah. Cek mutasi tetap wajib.

## Tidak dikerjakan

Tidak ada perubahan APK, webhook Telegram, atau route admin. Order tes `ORD-20261226-92AFAF` tidak disentuh.
