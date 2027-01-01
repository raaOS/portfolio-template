# Analisis: "Tagih via Link" Shopee Partner vs QRIS dinamis + deteksi

- **Tanggal:** 2026-12-31
- **Jenis:** analisis, tanpa ubah kode
- **Pemicu:** owner menemukan fitur Tagih via Link di Shopee Partner, tes link berhasil, tanya apakah berguna untuk flow pembayaran website

## Fakta dari 9 gambar owner

- Link `shopeepay.co.id/checkout/SPgf9WUL4GPhm`, Rp199.000, status Aktif, tipe Satu Kali, maks 1 pembayaran, dibuat 30 Des 2026 23:51, kedaluwarsa 31 Des 2026 23:51 (24 jam), deskripsi "template demo mac os".
- Dibagikan via WhatsApp; preview "ShopeePay Seamless Payment shopee pay.co.id".
- Halaman checkout ShopeePay: Rp199.000, field Nama/Email/HP/Alamat Pengiriman, metode ShopeePay (terpilih), SeaBank/metode lain, Bayar Nanti, Kartu Kredit/Debit (abu-abu), Transfer Bank (VA).
- Form buat link: Nama Link, Jumlah Pembayaran, Deskripsi; Tipe Satu Kali; Masa Berlaku 24 jam; toggle Informasi Pembeli: Nama on, Alamat Pengiriman/HP/Email off.
- Dashboard merchant: Siap ditarik Rp4.625; Pendapatan Hari Ini Rp0; Transaksi Hari Ini 0; riwayat terakhir +Rp1.843 (27 Des 00:08, order tes QRIS). Belum memperlihatkan pembayaran link tercatat.

## Kondisi kode sekarang

- QRIS dinamis sudah ada: `convertStaticQRISToDynamic()` di `src/lib/billing/qris.ts`, endpoint `GET /api/billing/orders/[orderId]/qris`, ditampilkan di halaman order via `QRCodeSVG`. Log 2026-12-25 mencatat produksi `qrisDynamicEnabled: true`.
- Deteksi QRIS: `POST /api/billing/qris-detect` (owner-only + secret) -> `detectQrisPayment()` mencocokkan satu nominal Rp unik dari notifikasi Shopee Partner (`com.shopeepay.merchant.id`) ke tepat satu order aktif; set `waiting_verification` + `qris_detected_at`; tidak auto-aktivasi.
- Expiry order: `PENDING_PAYMENT_EXPIRY_HOURS = 4` (`src/lib/services/orderService.ts` baris 120). Teks banner expired di halaman order masih menyebut 24 jam (tidak sinkron).

## Penilaian

Berguna sebagai **metode tambahan/fallback**, belum layak jadi jalur utama checkout publik:

1. Pembuatan link manual di aplikasi; tidak terlihat API/otomatisasi di gambar. 1 order = 1 link = aksi owner.
2. Tidak ada webhook resmi. Konfirmasi tetap bergantung notifikasi Shopee Partner; untuk pembayaran via link belum terbukti paket, teks, dan jumlah nominalnya.
3. Nominal link tetap; harus diketik persis sama dengan `orders.amount` (termasuk kode unik). Salah ketik = tidak cocok; detektor menolak nominal ganda.
4. Metode Bayar Nanti/VA/kartu berpotensi beda waktu settlement, biaya/MDR, dan refund; belum ada data.
5. Link default 24 jam vs order 4 jam -> pembayaran bisa masuk saat order `expired` (kategori `late`).
6. Pembeli mengisi ulang data di halaman Shopee.

## Opsi

- **A (rekomendasi):** QRIS dinamis + deteksi tetap utama. Link dipakai manual untuk order chat-first/WA atau pembeli yang minta link; owner membuat link dengan nominal persis order dan masa berlaku sesuai sisa order, kirim via WA. Pilot tanpa ubah kode. Bila lolos uji, tambah kolom link di order + tampil di struk/panel (validasi domain `shopeepay.co.id/checkout/`).
- **B:** link jadi primary checkout — ditolak dulu: manual, tanpa API, deteksi belum terbukti.
- **C:** link otomatis per order di checkout publik — belum mungkin tanpa API pembuatan link.

## Verifikasi yang dibutuhkan sebelum integrasi

- Bayar nyata nominal kecil via link (bukan hanya buka halaman), catat notifikasi Shopee Partner, saldo "Siap ditarik", biaya, refund.
- Uji `parseQrisNotificationAmount` pada teks notifikasi link.
- Cek opsi masa berlaku link dan field wajib di halaman checkout.

## Riset internet API ShopeePay (2026-12-31)

Sumber resmi yang terbaca langsung:
- `https://product.shopeepay.co.id/integration/get-started/go` — mulai dengan menghubungi tim ShopeePay, tanda tangan NDA + commercial agreement; kredensial onboarding diberikan offline: Client ID, Client Secret, Public Key ShopeePay (PKIX), Callback URL, pasangan private/public key merchant. Sandbox/testing setelah perjanjian.
- `https://product.shopeepay.co.id/integration/api/access-token` — Access Token B2B `POST /v1.0/access-token/b2b` (grantType `client_credentials`), header X-CLIENT-KEY (`Client ID`), X-TIMESTAMP, X-SIGNATURE RSA SHA256; token Bearer 900 detik.
- `https://product.shopeepay.co.id/integration/api/merchant-presented-mode` — QRIS MPM dinamis: `/v1.0/qr/qr-mpm-generate` (service 47), notify `/v1.0/qr/qr-mpm-notify` (52), query `/v1.0/qr/qr-mpm-query` (51), cancel `/v1.0/qr/qr-mpm-cancel` (77), refund `/v1.1/qr/qr-mpm-refund` (78).
- `https://product.shopeepay.co.id/integration/api/checkout-with-shopeepay` — Checkout with ShopeePay: `/v1.1/debit/payment-host-to-host` (54) mengembalikan redirectUrl; notify `/v1.0/debit/notify` (56); status (55); cancel (57); refund (58).
- `https://product.shopeepay.co.id/integration/api/gateway` — AirPay Payment Gateway: sandbox `api.gw.uat.airpay.co.id`, production `api.gw.airpay.co.id`; Client ID + Secret Key HMAC SHA-256 setelah commercial agreement dengan AirPay.
- `https://product.shopeepay.co.id/integration/api/notify-transaction-status` — callback satu kali, tanpa retry otomatis; merchant wajib verifikasi signature, amount, originalPartnerReferenceNo, dan boleh query status.
- `https://shopeepay.co.id/merchant/daftar-qris` — "Link Pembayaran" disebut fitur aplikasi ShopeePay/Shopee Merchant (dibuat manual di app), bukan API. QRIS UMKM gratis biaya transaksi untuk nominal < Rp500rb.
- `https://shopeepay.co.id/bisnis` — ada tombol "Hubungi Tim Kami" (Google Form) untuk integrasi API.
- `developer.shopeepay.co.id` dan `partner.shopeepay.co.id` tidak resolve; `open.shopee.com` adalah Shopee Open Platform marketplace, bukan ShopeePay payment API.
- Proyek GitHub tidak resmi (`AlfinAI/QrisMerchantID`, `azizuzezo/shopeepay-api-gateway`) memakai token internal portal merchant (`B:...`) / OTP login, disclaimer sendiri menyebut mungkin melanggar ToS. Bukan API key resmi; jangan dipakai untuk flow produksi.

Kesimpulan tambahan: API resmi bisa didapat lewat perjanjian komersial/onboarding ShopeePay (tidak self-service di aplikasi merchant). Biaya/MDR, syarat badan usaha, dan lama approval tidak dipublikasikan di docs — harus ditanyakan ke tim ShopeePay.

## Koreksi arah "Shopee Open Platform v2" (2026-12-31)

Owner ditawari Gemini jalur SDK Open Platform v2 / omnichannel Official Partner. Itu **bukan API pembayaran**:
- `open.shopee.com` = API marketplace seller (produk, order, logistik, promosi, finance/escrow). SDK di GitHub (`congminh1254/shopee-sdk`, `mu-hanz/shoapi`, `EcomPHP/shopee-php`, `QuoVadis86/shopee-sdk`) hanya membungkus OAuth + HMAC untuk toko Shopee.
- Modul `payment` di SDK berisi escrow, income report/statement, payout, wallet transaction, installment — bukan pembuatan QRIS/checkout/link pembayaran.
- Jadi Open Platform v2 tidak bisa menggantikan ShopeePay Merchant API untuk menerima pembayaran di website, dan tidak menghapus syarat NIB/commercial agreement untuk payment gateway.
- Klaim "100% aman anti-blokir" tidak tepat sebagai jaminan; yang benar: endpoint resmi + OAuth mengurangi risiko pelanggaran ToS, tetapi tetap butuh approval aplikasi/partner dan mematuhi aturan API.
- Omnichannel (Jubelio/Desty/Ginee/BigSeller) juga untuk sinkronisasi toko Shopee, bukan payment gateway website.
- Rekomendasi tetap: QRIS dinamis + deteksi Shopee Partner (sudah live), opsional Tagih via Link manual; API ShopeePay resmi hanya jika siap syarat NIB + perjanjian komersial.

## Bot Telegram untuk membuat link penagihan (2026-12-31)

- Tidak ada API resmi Shopee untuk membuat link "Tagih via Link" dari luar aplikasi merchant; tidak ditemukan bot Telegram resmi/publik yang bisa membuat link tersebut.
- Bot Telegram hanya bisa memicu pembuatan link jika ada API di belakangnya. Opsi yang realistis:
  1. Bot membuat link halaman order situs sendiri (`/orders/<id>`) + QRIS dinamis lokal yang sudah ada; status tetap via notifikasi Shopee Partner. Tanpa NIB/API Shopee.
  2. Bot meneruskan link Tagih via Link yang dibuat manual owner di aplikasi Shopee.
  3. Bot memanggil ShopeePay Merchant API resmi (butuh NIB + NDA/perjanjian komersial; endpoint Checkout with ShopeePay/QRIS MPM, bukan persis Tagih via Link).
  4. Bot memakai payment gateway pihak ketiga yang punya API payment link (bukan Shopee; syarat KYC & MDR tergantung penyedia).
- Automasi UI aplikasi Shopee atau token internal merchant (`B:...`) tidak disarankan: rapuh, melanggar ToS, risiko akun dibekukan.

## Android app + bot di website (2026-12-31)

- Website/Cloudflare Worker tidak bisa memasang APK; butuh perangkat Android terpisah (HP fisik atau emulator/cloud phone) yang dihubungkan ke bot/website lewat HTTP.
- Emulator di VPS berat, rawan deteksi emulator/Play Integrity, dan IP datacenter memicu pembatasan akun.
- Automasi UI Shopee Merchant via accessibility/ADB berisiko melanggar ToS, rapuh saat UI berubah, dan bisa membekukan akun produksi. Tidak disarankan.
- Jalur aman: QRIS dinamis lokal + notifikasi HP (sudah ada), link order situs sendiri via bot, atau link Shopee manual yang diteruskan bot.

## Evaluasi wasmdroid (2026-12-31)

- `Aditya1404Sal/wasmdroid` (MIT, dibuat 6 Des 2026, ~2,8rb star): Android 15/16/17 (LineageOS 22.2/23.2/24) arm64 berjalan di tab browser via Linux kernel WASM + unkernel; bisa install APK, microG/Aurora Store, root terminal, adb via relay lokal, dan kontrol UI lewat AI/MCP.
- Bisa secara teori menjalankan APK Shopee Merchant dan mengotomasi klik buat link. Tapi bukan solusi produksi: butuh PC dengan tab browser terus terbuka (RAM tab ~2.5-2.8 GB, unduhan awal ~400-850 MB), bukan di Cloudflare Worker.
- Kompatibilitas Shopee Merchant belum teruji: LineageOS + microG + root + emulator-like, rawan diblokir Play Integrity/deteksi root/emulator. Automasi UI tetap berisiko ToS/ban; jaringan default lewat relay Finlandia atau relay lokal; OTP tetap manual.
- Telegram bot di Worker tidak bisa langsung menjangkau relay lokal; perlu PC bridge yang menjalankan bot + browser.
- Kesimpulan: cocok untuk eksperimen akun uji, bukan akun produksi. Jalur aman tetap QRIS dinamis + notifikasi, link order situs via bot, manual Tagih via Link, atau API resmi (NIB).

## Bot pengendali HP (2026-12-31)

Ada banyak, terbagi dua:
- Di dalam HP: Termux + skrip bot, MacroDroid/Tasker + AutoInput/accessibility, Auto.js/AutoX.js, Shizuku untuk akses level ADB tanpa root. HP harus tetap nyala, izin accessibility/notifikasi aktif, optimasi baterai dimatikan.
- Dari PC/server: `scrcpy` + ADB, `Appium`/`uiautomator2`, atau framework agent/MCP: `droidrun/droidrun` (MIT, ~10,5rb star, Python/CLI/MCP), `KnifeLemon/Droidline` (tanpa ADB/USB/root), `hridaya423/phonedriver` (MCP, minta konfirmasi sebelum bayar), `ghost-in-the-droid/android-agent` (ADB MCP, human-in-the-loop), `Zfinix/another` (mirror/control dari Mac + MCP), `AbuZar-Ansarii/Openclaw-phone-control` (Telegram + Ollama lokal, proyek kecil 39 star).
- Untuk kasus Shopee: secara teknis bisa dirangkai bot Telegram -> otomasi UI Shopee Merchant -> buat link -> kirim balik. Tapi tetap otomasi UI tanpa API resmi: risiko ToS/ban, rapuh, bisa terhalang FLAG_SECURE/Play Integrity. Tidak ada bot siap pakai khusus Tagih via Link Shopee.
- Rekomendasi: jika eksperimen, pakai HP cadangan + akun uji + open source yang diaudit; jangan beri akses penuh ke HP utama/akun produksi. Jalur aman tetap QRIS dinamis + notifikasi atau API resmi.

## Alur bot deteksi QRIS + Telegram yang sudah ada (2026-12-31)

- `qrisDetectService.ts`: notifikasi Shopee Partner → cocokkan nominal ke order aktif → status `waiting_verification` + `qris_detected_at`, catat `qris_detection_events`, kirim pesan Telegram ke admin dengan tombol "Verifikasi & Aktifkan" / "Batalkan Order". Duplikat dicegah lewat fingerprint; kasus ambigu/telat/unparsed diberi peringatan. Tidak pernah auto-aktivasi.
- `telegram/webhook/route.ts`: callback hanya dari `TELEGRAM_ADMIN_CHAT_ID`; aktivasi/batal dua langkah (`activate_` → pesan konfirmasi → `confirm_activate_`). Aktivasi memanggil `activateOrder`.
- `orderReceiptStage.ts`: halaman order pembeli sudah menampilkan tahap Pesanan → Bayar → Dicek → Siap; `waiting_verification` = "Pembayaran sedang dicek. Jangan bayar ulang.", setelah aktif = "Situs sudah online". Polling halaman memperbarui status.
- Yang belum ada: pengecekan otomatis ke dalam aplikasi Shopee Merchant (masih manual owner), dan notifikasi proaktif ke pembeli (WA/email) di luar perubahan halaman order.
- AI tidak diperlukan untuk parsing/pencocokan; aturan deterministik + konfirmasi owner lebih aman. Otomasi baca aplikasi hanya cocok sebagai alat bantu bukti (read-only, HP cadangan), bukan penentu lunas.

## Keputusan owner

- Untuk siapa link dipakai: fallback chat-first/WA atau semua pembeli?
- Bersedia buat link manual per order?
- Tes link tadi sudah bayar sungguhan atau baru buka halaman? Kirim teks notifikasi + perubahan saldo bila sudah.
- Tertarik mengajukan integrasi API resmi ShopeePay (perlu NDA + perjanjian komersial) atau tetap QRIS dinamis + deteksi?
