# Analisis: setting Depth Scroll di CRUD Video Hero lorong dinding

- **Tanggal:** 2026-12-25
- **Status:** Keputusan owner tercatat. Belum ada kode. Menunggu izin implementasi.
- **Permintaan:** apakah panel setting `/preview/depth-scroll` bisa dipasang di CRUD Video Hero untuk hero Spiral Museum Ramp; plus setting mengunci posisi lorong yang sekarang mengikuti kursor.

## Temuan

- Panel preview = variasi 8 (`public/depth-scroll/js/index8.js`), 20 kontrol + copy/reset.
- Homepage spiral (`spiralCorridorScene.ts`) memakai subset nilai tetap. `steer` dan `lift` sudah mengikuti kursor. `follow`, `offset`, `trail`, `speedClimb` belum di-port. `room` selalu nyala.
- Setting scroll demo (`distance`, `smooth`, `trail`, `speedClimb`) milik halaman gulir panjang, bukan hero satu layar.
- Kunci posisi lorong bisa: matikan `steer`/`lift`/`follow` + intro sweep. Sentuh HP sudah tidak menekuk kamera.

## Rekomendasi

Jangan salin panel demo utuh. Tambah kunci posisi + sedikit slider visual. Preview demo tetap tempat eksperimen.

## Keputusan owner (2026-12-25)

- Pilih opsi 2: kunci posisi + slider visual terbatas.
- Kunci hanya gerak yang mengikuti kursor. Gulir / geser kartu tetap jalan.
- Isi CRUD yang disepakati: saklar kunci; jika tidak dikunci, `bend follows pointer` dan `climb follows pointer`; plus `height`, `gap`, `visible depth`; tombol kembalikan nilai sekarang.
