# Analisis: loading dan notifikasi simpan Video Hero

- **Tanggal:** 2026-12-25
- **Status:** Analisis. Belum ada kode. Menunggu keputusan owner soal isi tombol saat menyimpan.
- **Permintaan:** loading bar saat simpan, notifikasi berhasil/gagal, rombak animasi progress simpan lama, minta opsi desain.

## Temuan

- Panel Video Hero tidak memakai `SaveActionBar`. Saat simpan, tombol hanya berganti jadi **Menyimpan…**. Hasil sukses/gagal hanya teks kecil di bawah tombol.
- Animasi lama ada di `SaveActionBar`: garis tipis + kilau menyapu. Dulu owner sudah menolak bar palsu 0→86% yang macet (`docs/tracker/logs/redesign_save_action_bar_progress_light_2026_12_20.md`).
- Simpan gaya hero adalah satu request PUT. Tidak ada progres byte sungguhan. Persen 0–100 akan palsu. Satu PUT pernah tercatat ~11 detik.
- Unggah berkas di Workspace sudah punya progres byte nyata (`xhr.upload.onprogress`). Simpan form CRUD tidak.

## Rekomendasi awal

Pasang bilah status di Video Hero: bar tak tentu saat menyimpan, lalu teks jelas berhasil atau gagal. Jangan pakai persen karangan. Rombak `SaveActionBar` global hanya jika owner minta, karena dipakai banyak panel.

## Keputusan owner (2026-12-25)

- Pilih opsi 4: rombak umpan balik simpan di semua panel Workspace.
- Tidak suka desain progress bar standar. Minta opsi visual lain.
- Lalu minta tombol **Simpan** biru `#1E45FB` yang saat proses berubah jadi bar hijau 0–100% di dalam tombol, lalu hijau **Tersimpan** / merah gagal plus alasan.
- Belum coding.

## Bantahan (SOUL.md)

Tombol yang berubah status: bisa, dan itu menyelesaikan keluhan “tidak tahu hasil simpan”.

Angka 0–100% di dalam tombol: ditolak untuk simpan form. Tidak ada data progres. Mengisi tombol dengan timer akan mengulang bar 86% yang macet, atau selesai sebelum request benar-benar selesai.

Isi hijau yang bergerak di dalam tombol tanpa angka persen: boleh, karena itu tanda “sedang jalan”, bukan klaim selesai sekian persen.

## Keputusan dibutuhkan

Owner pilih: isi tombol bergerak tanpa persen, atau tetap minta angka 0–100% palsu. Lalu izinkan coding.
