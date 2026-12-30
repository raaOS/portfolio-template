# Analisis: founder-skill untuk bisnis template

- **Tanggal:** 2026-12-29
- **Status:** Analisis saja. Kode, harga, dan alur jual tidak diubah.
- **Sumber:** README + SKILL.md + `panel.py` + `unit_economics.py` di https://github.com/Jakeschincariol/founder-skill (commit tunggal 2026-10-07). Konteks produk: harga default Rp199.000, managed service, audiens di `src/components/landing/templates.ts`.

## Pertanyaan owner

Nilai apakah repo founder-skill berguna atau tidak.

## Kesimpulan

Sebagai paket utuh untuk Make it Better Studio: tidak layak dipasang dan dijalankan 11 langkah.

Yang masih berguna, tanpa memasang skill: kerangka pertanyaan dewan (pasar, bukti, distribusi) dan pemetaan pesaing dari sumber publik.

Yang menyesatkan jika dipercaya: panel 100 pembeli simulasi, Van Westendorp dari jawaban simulasi, tangga harga good/better/best, dan vonis "Profitable" dari `compile.py`.

## Bukti ketidakcocokan

- Produk sudah live (produksi 1.6.40). Paket ini dirancang untuk ide yang belum dibuka; contohnya kafe matcha di Toronto.
- `panel.py` menulis pendapatan sebagai `$` per tahun dan memakai nama pembeli Barat.
- `unit_economics.py` mencetak semua uang dengan `$`, modelnya unit per hari.
- `founder-pricing` menyarankan tangga harga. Aturan terkunci: satu harga, tidak ada Lite/Pro.
- Skill mengasumsikan Claude Code, sub-agent, dan folder `founder/` di proyek. Workspace ini bukan Claude Code. Menaruh `founder/` di repo jual mencampur dokumen bisnis dengan kode produk.
- Audiens jual di landing: desainer, fotografer, ilustrator, seniman 3D, editorial. Itu pasar sempit yang sudah dipilih; paket ini akan mendorong "cari celah baru" dan ganti merek.

## Rekomendasi

Jangan clone ke repo ini. Jangan ubah harga atau paket karena keluaran skill. Jika owner ingin uji bisnis, kerjakan terpisah: 5 percakapan pembeli sungguhan, daftar pesaing Indonesia, dan hitungan Rupiah dari biaya Cloudflare + waktu owner per klien.
