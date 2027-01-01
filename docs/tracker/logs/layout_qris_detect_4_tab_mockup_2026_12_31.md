# Layout QRIS Detect 4 tab sesuai mockup 1.6.0

- **Tanggal:** 2026-12-31
- **Izin owner:** “buat seperti ini, color disesuaikan” plus mockup 4 layar Status / Webhook / Riwayat / Pengaturan.
- **Versi APK:** 1.6.0 / versionCode 8. Nama file tetap `qris-detect.apk`. `APP_VERSION` situs tetap 1.6.46.
- **Yang berubah:**
  - Empat tab bawah: Status, Webhook, Riwayat, Pengaturan.
  - Warna merek: cobalt `#1E45FB`, lime `#CDF22B`, tinta `#0D0D10`, latar `#F8F8F6`.
  - Status: chip Aktif/Mati, kartu siap, izin + baterai berdampingan, aktivitas hari ini dari riwayat nyata, notifikasi terakhir.
  - Webhook: salin URL, lihat/sembunyikan secret, tes, simpan, hasil tes terakhir.
  - Riwayat: cari, filter Semua / Sukses / Tes / Gagal, badge HTTP, nominal chip lime.
  - Pengaturan: baris izin, baterai, mulai otomatis iQOO membuka pengaturan Android. Tidak ada sakelar palsu.
  - Tombol sekunder Material sempat menelan teks `Atur`; tint diperbaiki ke cobalt lembut + teks cobalt.
  - Tampilan lama `null` pada hasil tes dibersihkan di parser tampilan.
- **Tidak dipasang dari mockup:** angka contoh, sakelar deteksi/baterai yang tidak mengontrol sistem, baris dokumentasi/cache yang tidak ada di aplikasi.
- **Bukti:** `assembleDebug` SUCCESS. `aapt`: versionName `1.6.0`, versionCode `8`. `adb install -r` Success di iQOO Z9 5G. Layar dicek: 4 tab tampil. Status chip Aktif, hari ini Total 1 / Sukses 1 / Gagal 0. Filter Tes menyisakan tes koneksi. Filter Gagal kosong. Cari `1843` menampilkan Rp 1.843. Pengaturan menulis Versi 1.6.0.
- Belum commit/deploy.
