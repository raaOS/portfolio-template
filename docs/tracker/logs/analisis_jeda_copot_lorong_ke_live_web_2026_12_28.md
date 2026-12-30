# Analisis: jeda copot lorong sampai Live Web muncul

- **Tanggal:** 2026-12-28
- **Status:** Diagnosis lokal selesai. Kode tidak diubah. Menunggu izin owner.

## Pertanyaan owner

Apakah ada solusi nyata supaya efek lorong saat diklik sampai Live Web muncul terasa smooth, natural, tanpa jeda, dan transisinya tidak berhenti.

## Yang diukur

Homepage lokal `http://localhost:3000`, gaya hero `spiral`. Rute `/preview/*` sudah dihangatkan dev server. Waktu dihitung dari klik kartu.

| Uji | Viewport | Iframe `src` | Iframe `load` | Fade mulai | Jeda setelah angkat ~860 ms | Frame terlama saat angkat |
|---|---|---|---|---|---|---|
| OS Desktop | 1920×1080 | 852 ms | 1821 ms | 1877 ms | 1017 ms | 16,6 ms |
| Spatial Gallery | 1920×1080 | 852 ms | 1857 ms | 1894 ms | 1034 ms | 16,7 ms |
| LeafThrough | 1920×1080 | 861 ms | 1809 ms | 1861 ms | 1001 ms | 8,6 ms |
| LeafThrough | 390×844 | 858 ms | 1599 ms | 1633 ms | 773 ms | 41,7 ms |

Indikator "Memuat demo live…" tidak pernah muncul (`loadingAt: null`) karena overlay baru tampil setelah iframe siap.

## Akar

Alur sekarang memang memutus gerak:

1. Klik → gambar dinding terbang 0,86 dtk (`LIFT_SECONDS` di `spiralCorridorScene.ts`). Saat ini angkat sudah ringan.
2. `onLiftComplete` baru memasang `src` iframe (`SpiralHero.tsx`).
3. Overlay Live Web tetap opacity 0 sampai `onLoad`.
4. Baru kemudian crossfade 280 ms.

Jeda ~0,8–1,0 dtk itu waktu muat iframe **setelah** gambar sudah diam. Mata melihat transisi berhenti.

Ini sisa perbaikan 2026-12-27: iframe ditunda sampai angkat selesai supaya boot demo tidak menahan main thread di tengah terbang.

## Uji tumpang: muat iframe saat gambar masih terbang

Satu iframe tersembunyi `/preview/infinite-canvas` dipasang saat klik, tanpa mengubah kode aplikasi. Hasil:

- Long task 84 ms di 444 ms, masih di tengah angkat.
- Frame 75 ms di 525 ms. Tanpa tumpang, frame angkat desktop ~8–17 ms.
- Jangan diklaim sebagai waktu buka Infinite Canvas normal: setelah 860 ms aplikasi juga memasang iframe kedua, jadi ada dua demo WebGL. Fade uji itu 4925 ms, terkontaminasi.

Kesimpulan uji ini hanya: boot iframe di tengah angkat masih bisa membuat gerak tersendat. Itu selaras dengan log 2026-12-27 (long task ~82 ms).

## Solusi yang nyata

Tidak ada cara jujur membuat iframe demo selalu siap tepat saat gambar mendarat. Yang bisa dijamin: **gerak visual tidak berhenti**.

### Opsi 1 — rekomendasi

Jaga angkat tetap tanpa iframe. Begitu gambar mendarat, langsung tampilkan jendela Live Web. Gambar yang sudah diam tetap di kotak demo sampai iframe siap, lalu crossfade. Kalau iframe sudah siap, crossfade langsung.

Yang selesai: jeda diam setelah mendarat. Transisi tidak putus.
Yang tidak selesai: isi demo live tetap bisa muncul belakangan, mengikuti kecepatan muat. Di HP, Live Web tetap penuh layar.

### Opsi 2

Mulai muat iframe saat klik, overlay tetap tersembunyi sampai angkat selesai.

Bisa memperpendek tunggu jika muat selesai dekat waktu mendarat. Hari ini terbukti bisa mengembalikan tersendat di tengah terbang. Tidak direkomendasikan sebagai langkah pertama.

### Opsi 3

Hangatkan satu preview saat hover/fokus kartu.

Membantu desktop jika pengunjung sempat mengarah ke kartu. Ketukan pertama di HP tetap menunggu. Tidak menghapus jeda di semua device.

## Izin

Mengubah kapan Live Web muncul setelah gambar mendarat = ubah perilaku visual yang sudah ada. Tunggu keputusan owner. Jangan mulai boot iframe di tengah angkat tanpa ukur ulang.

## Belum dicek

- Produksi 1.6.30. Pengukuran ini lokal, kode copot belum di-commit/deploy.
- Jaringan lambat / `saveData`.
- Buka ulang template yang sama setelah iframe di-cache browser.
- Depth Scroll: pemanasan dev sempat 500, tidak diukur di klik.
