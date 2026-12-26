# Analisis: celah deteksi QRIS otomatis, termasuk bayar bersamaan

- **Tanggal:** 2026-12-25
- **Jenis:** analisis, tanpa ubah kode
- **Pemicu:** owner pilih deteksi otomatis + aktivasi tetap owner; minta dicek celah curang dan salah masuk jika A dan B bayar bersamaan

## Jawaban inti

Urutan waktu tidak dipakai. Yang membedakan order adalah **nominal persis** (`orders.amount` = harga + kode unik).

Selama kode unik nyala, A dan B tidak pernah ditagih nominal yang sama. Index D1 `idx_orders_amount_active` menolak dua order aktif dengan `amount` identik. A bayar Rp199.247 dan B bayar Rp199.812, meski detiknya sama, masing-masing ketemu ordernya.

"Siapa duluan" hanya jadi masalah jika dua pembayaran bernominal sama.

## Yang sudah dijaga kode sekarang

- Default `qrisUniqueAmountEnabled: true`.
- Alokasi offset acak + retry jika INSERT kena UNIQUE `amount`.
- Index unik hanya untuk `pending_payment` / `waiting_verification` / `activating`.
- Late payment: jika order expired dan nominal sudah dipakai order aktif lain, unggah bukti ditolak + alert owner.
- Aktivasi saat ini masih wajib ada `payment_proof_url`, kecuali jalur `allowExpired`.

## Celah yang tetap ada

1. **Kode unik dimatikan.** Dua order bisa sama-sama Rp199.000. Bayar bersamaan tidak bisa dipisah. Deteksi otomatis wajib kode unik tetap nyala.
2. **Bayar telat setelah slot dipakai ulang.** Order A expired, nominal 199.247 dilepas, order C dapat 199.247. A baru bayar. Satu nominal, dua calon order. Jangan auto-cocokkan; tahan untuk owner, sama seperti guard late payment sekarang.
3. **Pembeli bayar nominal salah / QR statis diketik manual.** Tidak cocok ke order mana pun. Masuk antrean "uang masuk tanpa order".
4. **Satu orang bayar dua kali.** Notifikasi kedua tidak boleh membuka order lain. Simpan sidik notifikasi, tolak duplikat.
5. **Notifikasi lama terkirim ulang setelah nominal dipakai order baru.** Cocokkan hanya jika waktu bayar masuk jendela order, dan nominal itu belum terpakai untuk order lain.
6. **Notifikasi palsu di HP.** Aplikasi lain bisa meniru teks. Hanya terima dari paket aplikasi merchant yang diizinkan. Owner tetap aktivasi.
7. **Webhook tanpa tanda tangan.** Orang luar bisa POST "lunas". Wajib secret/HMAC.
8. **HP mati / notifikasi telat.** Bukan salah masuk, tetapi deteksi bolong. Jalur manual tetap ada.
9. **Nama pengirim tidak bisa jadi kunci.** Notifikasi sering tanpa identitas pembeli yang andal. Jangan cocokkan pakai nama.

## Aturan aman jika dikerjakan nanti

- Kode unik wajib nyala.
- Cocokkan nominal persis ke tepat satu order aktif.
- Jika 0 atau >1 kandidat: jangan ubah status, kabari owner.
- Jangan auto-aktifkan. Jangan auto-deploy.
- Owner tetap cek mutasi sebelum aktivasi; deteksi hanya mempercepat antrean.
- Bukti unggahan tetap opsional sebagai sinyal, bukan sumber kebenaran.

## Rekomendasi

Skenario A dan B bayar bersamaan aman jika kode unik tetap nyala. Celah salah masuk yang nyata ada di kode unik mati, bayar telat setelah slot dipakai ulang, nominal salah, notifikasi dobel/palsu, dan webhook tanpa secret.
