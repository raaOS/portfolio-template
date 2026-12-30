# Analisis: recheck copot lorong ke Live Web, apakah sudah paling baik

- **Tanggal:** 2026-12-28
- **Status:** Recheck lokal selesai. Kode tidak diubah. Menunggu izin owner.
- **Lanjutan dari:** [`bugfix_jendela_live_web_langsung_setelah_mendarat_2026_12_28.md`](bugfix_jendela_live_web_langsung_setelah_mendarat_2026_12_28.md)

## Pertanyaan owner

Cek kembali apakah transisi klik kartu lorong sampai Live Web sudah paling baik.

## Yang sudah benar

Homepage lokal `http://localhost:3000`, gaya hero `spiral`. Waktu dihitung dari klik.

- Jendela Live Web mulai tampil ~879–886 ms, penuh ~1071–1078 ms.
- Selama iframe belum siap, kotak demo menahan gambar dinding yang sudah mendarat. Screenshot hold OS Desktop, LeafThrough HP, dan Spatial Gallery HP sesuai.
- Iframe tetap baru dimuat setelah angkat (~857–864 ms).
- Info mulai tertutup. Tutup mengembalikan lorong. Desktop dan HP dicek.
- OS Desktop, Infinite Canvas, dan Depth Scroll tidak memakai penanda `[data-preview-loading]`. Setelah settle, demo tampil.

Opsi 1 sudah menghilangkan jeda diam tanpa jendela. Itu belum sama dengan transisi terbaik.

## Yang masih bolong

`SpiralHero.tsx` menganggap iframe siap pada `onLoad`, lalu crossfade 280 ms, lalu `canvasSettled` menyembunyikan gambar mendarat (`setLiftHeldVisible(false)`).

`MagazineShowcase.tsx` sudah menunggu lebih lama: dokumen ter-paint, dan untuk `spatial-gallery` + `leafthrough` menunggu `[data-preview-loading]` hilang.

| Uji | Viewport | `onLoad` | Fade | Settle | Penanda hilang | Catatan |
|---|---|---|---|---|---|---|
| Spatial Gallery | 1920×1080 | 1779 ms, penanda ada | 1797 ms | 2072 ms | 2664 ms | Setelah settle, kotak demo hitam ~0,6 dtk |
| LeafThrough | 1920×1080 | 1729 ms, teks “MENYIAPKAN HALAMAN” | 1746 ms | 2105 ms | 1955 ms | Crossfade ke layar siapkan halaman |
| OS Desktop | 1920×1080 | 2484 ms, penanda tidak ada | 2507 ms | 2774 ms | — | Hold gambar diam ~1,4 dtk |
| Infinite Canvas | 1920×1080 | 2133 ms | 2169 ms | 2427 ms | — | Setelah settle demo tampil |
| Depth Scroll | 1920×1080 | 2124 ms | 2229 ms | 2462 ms | — | Setelah settle demo tampil |
| LeafThrough | 390×844 | 1760 ms, penanda belum ada | 1783 ms | 2108 ms | 1958 ms | Penanda muncul setelah `onLoad` |
| Spatial Gallery | 390×844 | 1766 ms, penanda belum ada | 1793 ms | 2060 ms | 2685 ms | Penanda muncul setelah `onLoad`; settle masih menunggu adegan |

Di HP, `onLoad` untuk LeafThrough dan Spatial Gallery sempat tercatat tanpa penanda, lalu penanda muncul. Jadi `onLoad` saja tidak cukup.

Isi demo live tetap muncul belakangan. Itu batas muat iframe, selama iframe tidak di-boot di tengah angkat.

## Tingkat

🟠 Penting: Spatial Gallery bisa menampilkan kotak hitam setelah gambar mendarat disembunyikan, karena siap dihitung terlalu dini.

## Opsi

1. **Rekomendasi.** Pakai syarat siap yang sudah ada di `MagazineShowcase`: tahan gambar mendarat sampai dokumen ter-paint dan penanda deferred hilang, baru crossfade. Jendela tetap tampil setelah mendarat. Iframe tetap dimuat setelah angkat.
2. Hangatkan preview saat hover/fokus. Membantu desktop jika pengunjung sempat mengarah ke kartu. Ketukan pertama di HP tetap menunggu.
3. Muat iframe saat klik, di tengah angkat. Sudah diukur bisa mengembalikan tersendat. Jangan dipakai dulu.

Yang tidak selesai oleh opsi 1: waktu muat demo pertama tetap mengikuti jaringan dan berat template. Di HP, Live Web tetap penuh layar.

## Izin

Mengubah kapan gambar mendarat dilepas = ubah perilaku visual yang sudah ada. Tunggu keputusan owner.

## Belum dicek

- Produksi 1.6.30. Kerja ini lokal, belum commit/deploy.
- Jaringan lambat / `saveData`.
- `prefers-reduced-motion`.
- Buka ulang template yang sama setelah cache browser.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
