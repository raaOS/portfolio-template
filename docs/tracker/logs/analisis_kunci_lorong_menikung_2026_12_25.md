# Analisis: kunci lorong dalam posisi menikung

- **Tanggal:** 2026-12-25
- **Status:** Analisis. Belum ada kode. Menunggu izin owner.
- **Permintaan:** owner ingin bisa mengunci lorong saat sedang menikung.

## Temuan

- Kunci sekarang (`lockPointer`) membekukan kursor ke 0,0 dan memaksa `steer`/`lift` jadi 0. Lorong selalu lurus.
- `onPointerLeave` mengembalikan target kursor ke tengah. Saklar kunci ada di luar pratinjau, jadi saat owner pindah kursor ke saklar, lorong sudah mulai kembali lurus.
- Sentuhan HP tidak menekuk kamera. Pose beku harus tersimpan di D1 agar homepage sama di semua perangkat.
- Keputusan sebelumnya: kunci hanya gerak kursor, gulir tetap jalan.

## Risiko

- Mengunci "pose saat klik saklar" sering menangkap lorong yang sudah kembali ke tengah.
- Pose hanya di memori pratinjau hilang saat refresh homepage.

## Rekomendasi

Saat kunci nyala, lorong berhenti mengikuti kursor dan menahan pose tersimpan. Dua slider: belokan kiri-kanan dan naik-turun. Pose 0 = lurus. Simpan tetap eksplisit.

## Keputusan dibutuhkan

Owner pilih opsi, lalu izinkan coding.
