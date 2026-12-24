# 12. Standar Menulis Kode & Berburu Bug (Critical → Saran)

> **Wajib dibaca** sebelum: menulis/mengubah logika, memperbaiki bug, atau melakukan audit/review.
> Dokumen ini **melengkapi**, bukan menggantikan: aturan Ponytail + checklist kode (`AGENTS.md` §0), aturan refactor (`AGENTS.md` §5), dan aturan UI (`11_UI_UX_DESIGN_RULES.md`). Bila bertentangan, `AGENTS.md` menang.
> **Owner:** prompt siap salin untuk meminta AI lain mengecek/memperbaiki bug ada di **§10**.

Prinsip inti: **bug tersembunyi hampir selalu ada di perbatasan** (antar modul, antar lingkungan, antar format data) dan **di jalur yang jarang dijalankan** (error, retry, backup/restore, request bersamaan). AI yang hanya membaca file yang terbuka akan melewatkannya.

---

## 1. Skala Tingkat Temuan (pakai label ini di semua laporan)

| Tingkat | Definisi | Contoh nyata dari repo ini | Tindakan |
|---|---|---|---|
| 🚨 **DARURAT** | Sedang/akan merusak situs klien, uang, data, atau keamanan di produksi **sekarang** | `isD1Configured()` selalu `false` di Worker klien (T-002); rute `/preview/*` terbuka di situs klien (T-001); cleanup R2 salah prefix `sites/<siteId>/` (T-004) | Lapor owner segera, perbaiki pertama, wajib tes regresi |
| 🔴 **Fatal** | Kehilangan/korupsi data, bypass auth, uang salah hitung — tapi butuh kondisi tertentu | `restore-d1.ts` urutan skema terbalik + tabel hilang di backup (T-005); token wizard ditulis tanpa `JSON.stringify` (T-003) | Perbaiki di batch pertama, wajib tes |
| 🟠 **Penting** | Fitur salah/gagal di kasus nyata, race condition, kebocoran resource, error 500 | Kupon "bocor" saat cleanup `createOrder` gagal (F2); `schemaPromise` yang reject ter-cache permanen per isolate (F4); `consumeResetToken` mengabaikan `committed` (CR) | Perbaiki dengan izin owner bila menyentuh logika yang sudah ada |
| 🟡 **Rapikan** | Benar hari ini tapi rapuh: dead code, tipe longgar, duplikasi, komentar menyesatkan | Komentar `resolveBundlePercent` tidak sesuai kode (F9) | Kumpulkan, kerjakan bila disetujui |
| ⚪ **Saran** | Peningkatan opsional (DX, performa kecil, keterbacaan) | — | Cukup dicatat; jangan dikerjakan tanpa diminta (YAGNI) |

**Aturan penetapan tingkat:**
- Nilai dari **dampak × kemungkinan terjadi di produksi**, bukan dari seberapa "jelek" kodenya.
- Uang, auth, data klien, dan resource milik klien → minimal 🟠, naik ke 🔴/🚨 bila bisa terjadi tanpa kondisi aneh.
- Ragu antara dua tingkat → pilih yang lebih tinggi dan tulis alasannya.

---

## 2. Cara Menulis Kode

### 2a. Urutan kerja (jangan dilompati)
1. **Pahami dulu.** Baca tracker yang relevan, lalu telusuri kode yang terdampak, termasuk **semua caller** (`rg "namaFungsi"`).
2. **Tangga Ponytail** (`AGENTS.md` §0): perlu dibuat? → sudah ada di repo? → stdlib → fitur native → dependency yang sudah terpasang → satu baris → baru kode baru seminimal mungkin.
3. **Ikuti pola yang sudah ada** di modul itu (penamaan, error handling, bentuk respons API, mock tes).
4. **Diff sekecil mungkin.** Tidak ada "sekalian refactor" di luar tugas. File yang dulu dikunci boleh disentuh jika tugas membutuhkannya; perilaku tidak berubah tanpa izin owner.
5. **Verifikasi** (lihat §6), lalu laporkan apa yang **sudah** dan **belum** dicek.

### 2b. Aturan logika
- **Validasi di perbatasan** (request body, query, env, hasil `JSON.parse`, data D1/R2/KV), lalu percayai tipe di dalamnya. Pakai `zod` yang sudah terpasang.
- **Early return** untuk kasus gagal; jalur sukses tetap datar.
- **Server adalah sumber kebenaran** untuk uang, kuota, izin, dan nomor unik. Nilai dari client hanya saran.
- **Setiap return value yang membawa status wajib diperiksa** (`committed`, `changes`, `ok`, `success`). Mengabaikannya = bug diam.
- **Tulis berpasangan:** `JSON.stringify` ↔ `JSON.parse`, `setTimeout` ↔ `clearTimeout`, `addEventListener` ↔ `removeEventListener`, reserve ↔ release, upload ↔ rollback.
- **Operasi multi-langkah:** tentukan apa yang terjadi bila gagal di langkah ke-N (rollback, idempotent retry, atau status `PARTIAL_*` yang jujur). Jangan biarkan data setengah tertulis tanpa jejak.
- **Read-modify-write pada data bersama** (kuota kupon, nomor unik, koleksi JSON) wajib atomik: satu statement SQL bersyarat, `batch`, atau CAS + retry.
- **Jangan cache promise yang reject.** Memo `promise` harus di-reset saat gagal.
- **Error ke user: aman dan jujur.** Detail teknis ke log, pesan ramah ke UI, tanpa stack/secret.
- **Komentar menjelaskan *kenapa*.** Komentar yang menjelaskan *apa* akan basi dan menyesatkan.
- **Tidak ada nilai sakti di kode:** nomor WA, harga, domain, dan ID klien dibaca dari setting/env sesuai `AGENTS.md`.

---

## 3. Metode Berburu Bug

Jalankan teknik ini secara berurutan. Teknik 1–4 menemukan sebagian besar bug yang dilewatkan AI lain.

1. **Telusuri alur ujung ke ujung, bukan per file.** Input user → middleware → route → service → D1/R2/KV → respons → render client. Di setiap perpindahan tanyakan: bentuk datanya sama? `null` vs `undefined` vs `""`? string vs number? sudah di-stringify atau belum?
2. **Bandingkan lingkungan.** Kode yang lolos di `next dev` bisa mati di Worker klien: binding `env.DB` vs `process.env`, Edge vs Node API, `CUSTOMER_SITE_ID`, deferred R2 (bucket belum ada), domain storefront vs situs klien. Pertanyaan wajib: **"Apakah ini berjalan sama di storefront owner dan di Worker klien?"**
3. **Cek semua caller dan semua writer.** Fungsi yang diubah: siapa saja pemanggilnya? Data yang dibaca: siapa saja penulisnya, dan apakah formatnya sama? (Contoh nyata: panel "Pesan Masuk" tidak punya writer sama sekali, sehingga selamanya kosong.)
4. **Serang setiap asumsi: "kapan ini salah?"**
   - Data: kosong, `null`, array kosong, sangat besar, unicode/emoji, spasi, huruf besar-kecil, zona waktu (WIB vs UTC).
   - Waktu: dua request bersamaan, double-click, dua tab, retry setelah timeout, request datang terlambat (late payment).
   - Kegagalan: jaringan putus di tengah, D1 menolak, R2 belum aktif, token kedaluwarsa.
5. **Jalankan jalur yang jarang dijalankan di kepala (atau di tes):** backup → restore, rollback, cleanup, migrasi skema, onboarding ulang, ganti template, hapus akun. Di sinilah T-005 bersembunyi.
6. **Tulis invariant lalu cari pelanggarnya.** Contoh: "Setiap order `paid` punya entitlement", "Kuota kupon terpakai = jumlah redemption aktif", "Setiap file `.mp4` punya `-preview.mp4` + `.jpg`". Cari jalur kode yang bisa membuat invariant itu salah.
7. **Bedakan gejala dan akar.** Jangan tambal di tempat error muncul. Telusuri mundur sampai ketemu titik pertama nilainya salah, lalu cek apakah caller lain terkena akar yang sama.
8. **Curigai dokumen dan komentar.** Kode yang berjalan adalah kebenaran. `AGENTS.md` sendiri pernah memuat klaim usang yang baru terkoreksi setelah diaudit baris per baris.
9. **Cek perilaku browser nyata** untuk bug UI: auto-translate Chrome yang memutasi DOM (kasus hero demo → `translate="no"`), zoom 200%, `prefers-reduced-motion`, jaringan lambat, perangkat HP.

---

## 4. Katalog Pola Bug Tersembunyi (cek satu per satu saat review)

| Kategori | Pola yang dicari | Pertanyaan cek cepat |
|---|---|---|
| **Keamanan** | Route owner tanpa `requireOwnerMode()`/CSRF; query string-concatenation; HTML email tanpa escape (`buyerName`); secret ikut ke bundle client; rute khusus storefront terbuka di situs klien | Kalau saya pengunjung anonim di situs klien, apa yang bisa saya panggil? |
| **Uang & kuota** | Harga/diskon dihitung di client; reserve kupon tanpa release di jalur gagal; nomor unik bentrok tanpa guard; late payment tidak reserve ulang | Bayar dua kali, batal di tengah, atau dua orang bersamaan: hasilnya benar? |
| **Data & serialisasi** | Menulis objek tanpa `JSON.stringify`; `JSON.parse` tanpa try/catch; mencampur `db.ref` dengan `getD1Value` di path yang sama (`AGENTS.md` §5); `UPDATE` menimpa tanpa `COALESCE` | Tulis lalu baca balik: nilainya identik? |
| **Lingkungan** | `process.env` vs binding Worker; API Node di Edge; asumsi R2 selalu ada; path hardcode `portfolio-template` vs `tamplate-portofolio` | Berjalan di Worker klien dengan deferred R2? |
| **Async & cache** | Promise reject ter-cache; `await` di dalam loop yang mestinya `Promise.all` (atau sebaliknya); `catch {}` kosong; fire-and-forget tanpa penanganan error | Kalau panggilan pertama gagal, apakah panggilan kedua bisa berhasil? |
| **React** | `useEffect` tanpa cleanup/`AbortController`; stale closure; komponen didefinisikan di dalam komponen; setState saat render; dependency effect yang memicu loop | Unmount di tengah fetch: ada warning atau setState di komponen mati? |
| **Return value diabaikan** | `committed`, `meta.changes`, `ok`, boolean sukses yang tidak diperiksa; fungsi yang selalu `return false` | Apakah caller bisa membedakan berhasil dari gagal? |
| **Resource klien** | Operasi hapus tanpa cadangan/konfirmasi; prefix R2 terlalu luas | Bisakah perintah ini menghapus data klien yang salah? (`AGENTS.md` §1) |
| **Jalur langka** | Backup/restore tidak lengkap; urutan skema/migrasi; cleanup orphan menghapus side-car (`-preview.mp4`, `.jpg`) | Kapan terakhir jalur ini benar-benar dijalankan? |

---

## 5. Anti-Halusinasi: Verifikasi Setiap Temuan

- **Hit ≠ temuan.** Hasil grep, linter, atau detector hanyalah bukti awal. Baca konteksnya sebelum melapor.
- **Setiap temuan wajib punya:** `file:baris`, skenario konkret penyebab bug (langkah reproduksi), dan dampaknya. Tanpa skenario, turunkan tingkatnya atau buang.
- **Cari pembantah sebelum melapor:** apakah ada guard di caller, middleware, atau constraint DB yang sudah mencegahnya?
- **Untuk 🚨/🔴:** reproduksi dengan tes gagal (vitest) atau perintah nyata bila memungkinkan, lalu buktikan tes itu lulus setelah diperbaiki.
- **Jangan mengarang angka.** Jumlah tes, jumlah file, dan hasil gate harus disalin dari output perintah.

---

## 6. Gate Verifikasi Sebelum Klaim "Selesai"

```bash
npx tsc --noEmit -p tsconfig.json   # 0 error
npx eslint src                      # 0 error
npx vitest run                      # semua PASS (sebutkan angka file/tes dari output)
```

Tambahan sesuai kasus: tes regresi untuk setiap bug 🟠 ke atas, verifikasi browser untuk perubahan UI, dan `--dry-run` dulu untuk skrip yang menulis ke D1/R2 klien.

---

## 7. Format Laporan Temuan

```markdown
### [🔴 Fatal] Judul singkat yang menjelaskan dampak
- **Lokasi:** `src/lib/xxx.ts:120-135` (+ caller terdampak: `src/app/api/yyy/route.ts:42`)
- **Skenario:** langkah konkret yang memicu bug
- **Dampak:** apa yang rusak, untuk siapa (owner / klien / pengunjung)
- **Akar masalah:** kenapa, bukan hanya di mana
- **Usulan perbaikan:** minimal, sesuai pola repo
- **Butuh izin owner?** ya/tidak (ya bila mengubah logika yang sudah ada, bisnis, harga, teks hukum, atau tampilan visual shell OS)
- **Bukti/verifikasi:** tes / perintah / output
```

Urutkan laporan dari 🚨 → ⚪. Ringkasan untuk owner ditulis dalam bahasa awam.

---

## 8. Checklist Singkat (salin ke akhir pekerjaan)

- [ ] Semua caller/writer dari kode yang diubah sudah dicek
- [ ] Berjalan sama di storefront owner **dan** Worker klien (termasuk deferred R2)
- [ ] Jalur gagal: tidak ada data setengah tertulis, error aman, tidak ada `catch {}` kosong
- [ ] Request bersamaan / double-submit aman
- [ ] Return value status diperiksa; promise reject tidak ter-cache
- [ ] Effect React punya cleanup; tidak ada komponen di dalam komponen
- [ ] Tidak ada secret/nilai sakti di kode client
- [ ] Gate `tsc` + `eslint` + `vitest` lulus, angka disalin dari output
- [ ] Area wajib (§9) → review adversarial terpisah sudah dijalankan dan temuannya diverifikasi
- [ ] Tracker log diperbarui; CHANGELOG bila fitur/bugfix template

---

## 9. Review Adversarial ("Coba Rusak Kode Ini")

Review biasa bertanya "sudah benar?" dan cenderung mengonfirmasi asumsi penulis. Review adversarial bertanya **"bagaimana kode ini bisa dirusak?"** dan berperan sebagai penyerang atau pengguna iseng. Penulis kode punya titik buta karena membaca *niatnya*, bukan *perilaku sebenarnya*, jadi reviewer harus **terpisah**.

### 9a. Kapan wajib
- Perubahan di area **uang/kuota** (order, kupon, harga, nomor unik, entitlement), **auth/izin** (login, owner mode, CSRF, token, reset password), **upload/media R2**, **data/resource klien** (onboarding, backup/restore, hapus, migrasi skema), dan **skrip yang menulis ke D1/R2 klien**.
- Setiap perbaikan temuan 🚨/🔴.
- Area lain: opsional, sesuai pertimbangan atau permintaan owner.

### 9b. Cara menjalankan
1. Pakai **konteks baru**: subagent, sesi baru, atau model lain. Jangan sesi yang menulis kodenya.
2. Berikan **hanya kode/diff + tujuan fitur**. Jangan sertakan alasan penulis ("saya menulis begini karena…"), karena itu menularkan asumsi.
3. Pakai prompt di §9c.
4. **Verifikasi setiap temuan** dengan aturan §5. Reviewer adversarial juga bisa terlalu curiga: temuan tanpa skenario konkret atau yang sudah dicegah guard di tempat lain dibuang, dan alasannya dicatat.
5. Temuan yang terverifikasi diperbaiki (dengan izin owner bila mengubah logika yang sudah ada), lalu diberi tes regresi.

### 9c. Prompt standar

```text
Kamu adalah penyerang dan penguji yang skeptis. Tugasmu MERUSAK kode berikut, bukan memujinya.
Tujuan fitur: <jelaskan singkat>.
Konteks repo: Next.js di Cloudflare Workers; 1 klien = 1 akun Cloudflare (D1 + R2); situs klien
bisa berjalan tanpa R2 (deferred R2); route owner dijaga requireOwnerMode() + CSRF.

Cari skenario KONKRET yang membuat kode ini:
1. menghasilkan data/uang/kuota yang salah,
2. bisa dipakai orang yang tidak berhak (anonim, klien lain, pengunjung situs klien),
3. gagal di tengah dan meninggalkan data setengah jadi atau resource bocor,
4. rusak saat dua request datang bersamaan / double-submit / retry,
5. berbeda perilaku di Worker klien dibanding lokal atau storefront owner,
6. menerima input aneh (kosong, null, sangat besar, unicode, tipe salah) tanpa validasi.

Setiap temuan wajib punya: file:baris, langkah reproduksi, dampak, dan tingkat
(🚨 DARURAT / 🔴 Fatal / 🟠 Penting / 🟡 Rapikan / ⚪ Saran).
Kalau suatu kategori tidak bermasalah, tulis "tidak ditemukan". Jangan mengarang.
```

### 9d. Contoh perbedaan hasil

| Review biasa | Review adversarial |
|---|---|
| "Logika diskon kupon sudah benar." | "Dua pembeli memakai kupon terakhir di milidetik yang sama → keduanya lolos karena cek kuota dan penulisannya tidak atomik." |
| "Tambahkan komentar." | "`createOrder` gagal setelah kupon di-reserve → kuota tidak dikembalikan" (temuan nyata F2). |
| — | "Promise inisialisasi skema yang reject tersimpan di cache → semua request di isolate itu gagal sampai restart" (temuan nyata F4). |

---

## 10. Prompt Siap Salin untuk Owner

Ganti bagian `<...>`. Aturan pakai: **pisahkan mencari dan memperbaiki**, **satu area per permintaan**, dan untuk prompt B pakai **sesi/agent/model berbeda** dari yang menulis kodenya.

### A. Cek bug (read-only)

```text
Baca docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md lalu ikuti metodenya.
Cek bug di: <nama fitur / folder / file>.
Mode READ-ONLY: jangan ubah kode, laporkan saja.
Gunakan skala 🚨/🔴/🟠/🟡/⚪ dan format laporan §7 (wajib file:baris + skenario reproduksi).
Urutkan dari 🚨 ke ⚪, dan tulis ringkasan untuk saya dalam bahasa awam.
```

### B. Review adversarial "coba rusak" (area uang, auth, upload, data klien)

```text
Baca docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md §9, lalu jalankan review adversarial
dengan prompt standar §9c terhadap: <file / fitur / commit>.
Tujuan fitur: <1-2 kalimat>.
Mode READ-ONLY. Setiap temuan wajib diverifikasi sesuai §5 sebelum dilaporkan.
```

### C. Perbaiki temuan

```text
Perbaiki temuan <ID/nomor> saja, sesuai docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md.
Tambahkan tes regresi, jalankan gate §6 (tsc, eslint, vitest), laporkan angka dari output,
dan perbarui tracker log.
```

> [!TIP]
> Klaim "sudah aman" atau "tidak ada bug" tanpa `file:baris` atau output perintah = belum terbukti. Minta buktinya.
