# Analisis: efek Live Web keluar/kembali ke dinding lorong tidak terlihat

- **Tanggal:** 2026-12-27
- **Status:** Diagnosis lokal selesai. Kode belum diubah. Menunggu izin owner untuk memperlambat dan menahan opacity saat kembali ke dinding.
- **Lanjutan dari:** [`bugfix_lorong_klik_dan_efek_live_web_2026_12_27.md`](bugfix_lorong_klik_dan_efek_live_web_2026_12_27.md)

## Keluhan owner

Efek Live Web keluar dari dinding dan kembali ke dinding tidak terlihat. Dugaan: terlalu cepat.

## Yang dicek

Homepage lokal `http://localhost:3000`, gaya hero `spiral`, viewport ~1132×906. Klik kartu OS Desktop di dinding kiri, lalu tutup. Transform, ukuran, dan opacity `.spiral-live-frame` diukur per frame.

Klaim log sebelumnya hanya memastikan demo terbuka/tertutup dan kanvas tetap terlihat. Animasi tidak diukur.

## Temuan

Animasi **berjalan**. Yang gagal adalah keterbacaannya.

1. **Buka terlalu cepat dan ease-out agresif.** CSS: `transform 320ms cubic-bezier(0.22, 1, 0.36, 1)`, opacity mulai `0.18`. Ukur: mulai 264×132; di ~93 ms sudah 876×436 (~80% jalan); penuh ~210–286 ms.
2. **Tutup pudar sebelum sampai dinding.** CSS: `transform 240ms`, `opacity 200ms` menuju `0`. Ukur: di ~101 ms opacity sudah ~0.20; di ~143 ms opacity < 0.05; frame baru dilepas ~261 ms. Mata melihat Live Web menghilang, bukan mendarat di gambar dinding.
3. **Bentuk awal tidak mengikuti gambar dinding.** Kartu OS Desktop ~265×770, frame ciut 264×132 karena skala seragam `min(lebar, tinggi)`.

`prefers-reduced-motion` di browser uji: tidak aktif.

## Usulan perbaikan (belum dikerjakan)

- Perlambat buka ~560 ms dan tutup ~500 ms; easing lebih rata.
- Opacity buka mulai lebih tinggi; saat tutup tahan opacity sampai dekat dinding, baru pudar.
- Skala X/Y terpisah agar frame berangkat dan pulang mengikuti kotak gambar di dinding.
- `prefers-reduced-motion` tetap instan.

## Izin

Mengubah durasi, opacity, dan skala animasi Live Web = ubah perilaku visual yang sudah ada. Tunggu izin owner.
