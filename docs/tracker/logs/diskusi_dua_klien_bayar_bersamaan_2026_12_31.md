# Diskusi dua klien bayar bersamaan

- **Tanggal:** 2026-12-31
- **Status:** Diskusi. Kode tidak diubah.
- **Kesimpulan:** Dua checkout/bayar bersamaan tidak boleh saling menimpa order, selama kode unik QRIS tetap nyala. Masing-masing dapat nominal berbeda. Deteksi mencocokkan per nominal. Owner tetap cek mutasi per order.
- **Sisa risiko:** kode unik dimatikan; Shopee menggabung dua pembayaran jadi satu notifikasi berisi dua nominal (`unparsed`); satu notifikasi tertimpa sebelum HP membacanya; nominal order kedaluwarsa dipakai ulang lalu pembayar lama transfer telat (`ambiguous`/`late`).
