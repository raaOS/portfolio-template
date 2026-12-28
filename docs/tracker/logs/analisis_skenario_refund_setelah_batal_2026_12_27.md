# Analisis skenario refund setelah order dibatalkan

- **Tanggal:** 2026-12-27 00.22
- **Permintaan owner:** pikirkan kebingungan pembeli jika order sudah dibatalkan tetapi refund belum, jalur chat, dan apakah perlu jawab otomatis.

## Temuan kode

- Batal manual tidak mengirim email pembeli. Email batal hanya untuk batal otomatis 7 hari.
- Tombol `Chat Admin` ada di blok unggah bukti. Blok itu disembunyikan saat status `canceled`, jadi tombol chat ikut hilang.
- Teks WA yang ada berbunyi pembeli sudah memesan, bukan menanyakan refund.
- Jika nomor WA admin kosong, cadangan “balas email struk” juga ikut hilang karena berada di blok yang sama.
- Tidak ada status `refund_pending` / `refunded`. Sistem tidak tahu uang sudah dikembalikan atau belum.
- Deteksi QRIS hanya mencocokkan order `pending_payment`, `waiting_verification`, `activating`. Bayar setelah batal menjadi `unmatched`.
- Order `activated` tidak bisa dibatalkan lewat tombol batal.

## Kesimpulan

Pembeli bisa bingung. Chatbot penjawab refund tidak perlu. Yang perlu: struk batal tetap menjelaskan status uang, tombol chat tetap ada, owner jawab manual.
