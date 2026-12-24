# Rombak Animasi & Permukaan SaveActionBar (v1.6.18)

- **Tanggal:** 2026-12-20
- **Status:** 🟢 Completed & terverifikasi lokal (`npx tsc --noEmit` 0 error, `npx eslint` 0 error pada `SaveActionBar.tsx`, `vitest` `SaveActionBar.test.tsx` **6/6 PASS**). **Belum deploy.**
- **Keluhan Owner:** Animasi progress bar simpan terlihat jelek/macet dan permukaan hitam tidak disukai. Owner memilih opsi desain **Garis Tipis + Kilau**.

## Akar Masalah
- Bar progress memakai lebar tetap `0% → 86%` selama 1,6 detik lalu berhenti di 86% tanpa hubungan dengan selesainya request — tampak macet/palsu.
- Bilah memakai latar hitam `#0D0D10` yang terasa berat di atas panel Workspace terang.

## Perubahan (`src/components/admin/SaveActionBar.tsx`)
- **Permukaan kaca terang:** `bg-white/90 backdrop-blur-xl border-[#0D0D10]/10 text-[#0D0D10] shadow-lg shadow-black/5`; state error `bg-red-50/95 border-red-200`; teks/ikon status disesuaikan kontras (cobalt `#1E45FB`, emerald `#10B981`/`text-emerald-700`, merah `text-red-700`).
- **Progress bar "Garis Tipis + Kilau" di tepi bawah:** track tipis 3px biru muda `bg-[#DCE3FF]`; satu kilau lembut `linear-gradient(90deg, transparent → #1E45FB → #60A5FA → #FFFFFF → transparent)` selebar 40% menyapu perlahan `x: -120% → 280%` (`duration 1.8s`, `easeInOut`, berulang) dengan `role="progressbar"`; mode `prefers-reduced-motion` menampilkan segmen statis 40% tanpa animasi.
- **State selesai/gagal:** garis 3px terisi penuh via `scaleX` dari kiri — emerald saat `saved`, merah saat `error`.
- Tombol `Batal`, `Simpan Perubahan`, `Coba Lagi`, dan tutup error memakai focus-visible outline cobalt.

## Verifikasi
- `npx eslint src/components/admin/SaveActionBar.tsx` — 0 error/0 warning.
- `npx tsc --noEmit` — 0 error.
- `npx vitest run src/components/admin/__tests__/SaveActionBar.test.tsx` — **6/6 PASS**.

## Catatan Handoff
- Warna animasi bar: track `#DCE3FF`, kilau cobalt `#1E45FB` → biru terang → putih saat saving; emerald `#10B981` saat berhasil; merah `#EF4444` saat gagal.
- Belum ada deploy.
