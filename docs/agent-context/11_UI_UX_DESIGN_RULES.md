# 11. Aturan Desain UI/UX — Anti "AI Slop" (iOS/macOS)

> **Wajib dibaca AI sebelum mengerjakan UI/UX, komponen visual, copy antarmuka, atau redesign apa pun.**
> Dokumen ini bukan selera pribadi: ini keputusan owner yang mengikat. Bila bertentangan dengan preferensi model, dokumen ini menang.

## 1. Sumber & alat

| Item | Nilai |
|---|---|
| Skill | `unslop-anything` v3.5.0 (MIT, Erkam Yaman) |
| Lokasi terpasang | `~/.agents/skills/unslop-anything` (OpenCode membacanya di sana) |
| Konteks proyek | `.unslop-anything/chart.md` (dibaca setiap perintah skill) |
| Detector | `<skill-dir>/scripts/detect.js` atau `npx unslop-anything detect <path>` |
| Biaya | Dev-only lewat `npx`/skill. **Tidak menambah dependency** di `package.json` |

Instalasi ulang (bila mesin baru / skill hilang):

```bash
npx unslop-anything --agent opencode
```

Skill ini **tidak** mengubah kode aplikasi dan tidak ikut runtime/deploy.

## 2. Preferensi desain owner (TERKUNCI)

Arah visual yang disukai dan harus ditiru:

- **iOS native / macOS (Apple HIG).** Toolbar tenang satu baris, hairline pemisah, kontrol 28–32 px, radius 6–12 px, tipografi kecil-tegas, ikon glyph tanpa kotak berwarna.
- **Desktop OS simulator = identitas.** Window dengan traffic light, dock dengan magnifikasi, material/blur pada bar & sheet, animasi spring, wallpaper pengguna. Ini brand, bukan slop.
- **Monokrom + aksen pengguna.** Permukaan memakai token `src/app/globals.css`; warna aksen datang dari wallpaper/ikon pilihan pengguna.
- **Palet Resmi Storefront & Workspace — Minimal Brutalism (TERKUNCI 2026-12-16):**
  - Latar minimalis (75%): `#FFFFFF` (utama) & `#F8F8F6` (permukaan sekunder).
  - Tinta & garis tegas (15%): `#0D0D10` (judul, border `1.5px`, blok kontras gelap), isi `#2E2E35`, sekunder `#64646E`.
  - Aksen utama — Electric Cobalt (7%): `#1E45FB` (tombol utama, tab/langkah aktif, aksen brand).
  - Aksen sorotan — Acid Lime (3%): `#CDF22B` (badge sorotan, pil aktif, tombol CTA di atas blok hitam `#0D0D10`).
  - **Kontras wajib:** teks di atas `#CDF22B` wajib `#0D0D10` (dilarang teks putih di atas lime, dilarang teks lime di atas putih); teks di atas `#1E45FB` wajib `#FFFFFF`.
  - **Struktur (FLAT — TANPA SHADOW):** latar putih lega + border tegas `1.5px solid #0D0D10`. **DILARANG** memasang *hard offset shadow* (`box-shadow: 2px–4px 0`) atau shadow tebal di belakang komponen (keputusan owner 2026-12-16).
- **Standar Ruang Kerja CRUD Workspace (TERKUNCI 2026-12-19 — Editorial Minimalist):**
  - **Typographic-First / Zero Chrome:** kontrol sekunder (filter, tab, switch status, tag, chip alat, tombol Edit/Hapus/Pilih Semua/Grid-List) **tanpa border dan tanpa background kotak warna**. Kotak warna solid hanya dipakai untuk 1–2 CTA utama (`#1E45FB`) dan kolom input ketik.
  - **Interaksi warna saja (tanpa garis bawah & tanpa kotak hover):** warna default hitam (`#0D0D10`); saat hover/aktif cukup ubah warna teks/ikon + bobot huruf sesuai fungsi (`#1E45FB` biru untuk aktif/edit/pilih/unggah, hijau untuk tayang/aktif, merah `#DC2626` untuk hapus/batal). **Dilarang** garis bawah `border-b-2` pada tombol aktif.
  - **Input tanpa double border:** kolom input/textarea memakai **1 garis border** (`border-zinc-300`) yang berubah warna ke `focus:border-[#1E45FB] focus:outline-none` saat aktif — jangan menumpuk `focus-visible:outline-offset-2` di atas border.
  - **Checkbox & Switch kustom (anti native kotak browser & anti double-icon):** gunakan `<button type="button" role="checkbox" aria-checked={...}>` dengan ikon tunggal (`Circle` / `CheckCircle2`, tanpa border/background kotak) dan `<button type="button" role="switch" aria-checked={...}>` untuk toggle pill. Jangan gunakan `<input type="checkbox" className="sr-only">` yang rawan muncul ganda.
  - **Presisi tinggi tombol:** seluruh tombol kompak di dalam Workspace & modalnya wajib memakai reset `min-height: 0; min-width: 0;` (`.ws-shell` / `.ws-modal-root` di `admin-desktop.css`) agar tidak dipaksa `44px` oleh `globals.css`.
  - **Konten bersih tanpa overlay menutupi karya:** kontrol kartu diletakkan di bar atas/bawah sendiri agar foto/media tampil utuh 100%.

Yang **dilarang** muncul di UI baru:

- Gradient ungu/indigo/pink sebagai palet default; gradient text; blob blur dekoratif di belakang hero.
- "Tasteful default" generatif: kartu putih + border abu tipis + satu aksen biru + baris statistik + banner AI.
- Kartu di dalam kartu di dalam kartu; ikon di kotak berwarna pada setiap baris; emoji sebagai ikon.
- Label huruf kapital ber-tracking di atas setiap section (kecuali sengaja dipertahankan, lihat `chart.md` → Accepted).
- Angka/klaim karangan ("Dipercaya 10.000+", stat tile tanpa sumber), placeholder palsu, testimoni fiktif.
- Copy "Oops! Something went wrong", sapaan selamat datang yang memakan ruang utama, tombol tanpa kata kerja ("Lanjutkan", "Kelola").
- `transition-all`, hover-scale pada kartu, pulse dekoratif, animasi masuk di setiap section tanpa `prefers-reduced-motion`.
- `<div onClick>` untuk aksi/navigasi; focus ring dihapus tanpa pengganti; placeholder sebagai satu-satunya label; `alt` kosong untuk gambar bermakna.

Yang **wajib**:

- Setiap layar punya state **loading, empty, error (dengan sebab + langkah lanjut), dan offline** bila relevan.
- Elemen interaktif = `<button>` / `<a href>`; fokus `:focus-visible` selalu terlihat.
- Animasi hanya pada `transform`/`opacity`; hormati `prefers-reduced-motion`.
- Teks tetap terbaca pada 200% zoom dan ukuran teks terbesar.
- Hover bukan satu-satunya cara mengakses aksi/informasi.

## 3. Zona yang dikecualikan dari "penyembuhan"

Jangan "merapikan" area ini tanpa izin owner (juga dilindungi AGENTS.md §3):

- `src/components/os/**` — shell desktop, Window, Dock, jelly drag, z-index.
- `src/app/admin/desktop/**` — struktur 4 zona admin dan window frame-nya.
- Token & font (`src/app/globals.css`, `src/app/fonts.ts`).
- Teks brand, harga, dan alur pembelian template.

Perbaikan **aksesibilitas** dan **state error/empty** tetap boleh (dan wajib) di area tersebut.

## 4. Cara memakai skill

```text
/unslop-anything review halaman admin projects   diagnosis + skor, tanpa edit
/unslop-anything treat checkout                  diagnosa → arah 5 baris → fix → verifikasi
/unslop-anything style ios-native <layar>        terapi memakai sistem iOS HIG
/unslop-anything scan src/                       deteksi cepat, kode saja
/unslop-anything follow-up <layar>               bandingkan dengan kunjungan terakhir
```

Aturan pakai di repo ini:

1. **`treat`/`style` wajib menunggu persetujuan owner** untuk arah desain (sesuai AGENTS.md §0: perubahan logika/visual existing dilaporkan dulu).
2. Sebelum redesign besar, jalankan `record` lalu `record --check` setelahnya:
   ```bash
   npx unslop-anything record src/
   # ... setelah perubahan ...
   npx unslop-anything record --check   # exit 2 = ada link/field/handler/route yang hilang
   ```
3. `review`/`scan` **tidak** boleh dipakai sebagai alasan mengubah copy bisnis, harga, atau alur.

## 5. Kebijakan triase temuan detector

Detector membaca **kode**, bukan layar. **Hit ≠ temuan** (sama seperti aturan skill-nya):

- Verifikasi setiap hit di konteks file + baris sebelum melaporkan atau memperbaiki.
- Prioritaskan berurutan: **fungsional/aksesibilitas** (`clickable-div`, `focus-removed`, `placeholder-label`, `img-no-alt`, `zoom-disabled`, `oops-error`) → **kebenaran data** (`invented-stat`, `placeholder-content`, `unverified-claim`) → **visual generatif** (gradient, sparkle, nested-cards, icon-tile).
- Temuan yang cocok dengan `chart.md` → **Keep/Accepted**: jangan diubah dan jangan dilaporkan ulang.
- Yang tidak bisa diverifikasi dari kode (lag, keyboard menutupi input, tombol bergeser) ditulis **"tidak diverifikasi"**, bukan diklaim sebagai bug.

Perintah deteksi yang dipakai:

```bash
npx unslop-anything detect src/                  # ringkasan manusia
npx unslop-anything detect --json src/           # untuk agent/CI
npx unslop-anything detect --sarif out.sarif src/
npx unslop-anything detect --list-rules
```

Exit code `2` = ada temuan, `1` = error/tidak ada file yang didukung. Jangan pasang sebagai gate CI yang memblokir sampai temuan visual generatif ditriase — repo ini punya banyak pola brand yang sah.

## 6. Baseline 2026-12-10 (jangan dianggap "semua harus nol")

`npx unslop-anything detect src/` → **857 temuan di 210 dari 731 file** (182 *noticeable*, 675 *minor*).

| Rule | Jumlah | Sifat |
|---|---|---|
| `tracked-caps-label` | 229 | Sebagian besar label brand panel admin (Accepted) |
| `transition-all` | 93 | Perlu dirapikan saat menyentuh file terkait |
| `clickable-div` | 67 | **Aksesibilitas — prioritas** |
| `sparkle-icon` | 57 | Sebagian penanda fitur AI (sah bila diberi label) |
| `status-dot` | 56 | Sebagian indikator status nyata |
| `placeholder-label` | 54 | **Aksesibilitas — prioritas** |
| `hover-scale` | 46 | Visual generatif |
| `emoji-icon` | 42 | Mayoritas di kamus/teks konten, bukan ikon UI |
| `focus-removed` | 40 | **Aksesibilitas — prioritas** |
| `icon-tile` | 39 | Visual generatif |
| `reduced-motion` | 39 | Motion |

Angka ini adalah **titik awal**, bukan target yang harus dinolkan sekaligus. Penurunan angka hanya berarti bila temuan yang tersisa memang sudah diverifikasi.

## 7. Checklist review UI sebelum merge

- [ ] Tidak ada aturan "dilarang" di §2 yang masuk.
- [ ] Loading / empty / error / offline ada dan jujur (tidak ada "Oops" tanpa langkah lanjut).
- [ ] Semua kontrol bisa dicapai keyboard; `:focus-visible` terlihat.
- [ ] Input punya label asli; gambar punya `alt` bermakna atau `alt=""` dekoratif.
- [ ] Terbaca di 200% zoom dan layar 375 px.
- [ ] Animasi hanya transform/opacity + `prefers-reduced-motion`.
- [ ] Tidak ada angka, testimoni, atau logo yang tidak bersumber.
- [ ] `npx unslop-anything detect` pada file yang diubah tidak menambah temuan baru.
- [ ] File di §3 tidak tersentuh tanpa izin.

---

_Terakhir diperbarui: 2026-12-10. Sumber aturan: `.unslop-anything/chart.md` + keputusan owner._
