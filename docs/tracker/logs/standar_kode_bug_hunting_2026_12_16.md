# Tracker Log: Standar Menulis Kode & Berburu Bug (Dokumentasi)

**Status:** 🟢 Completed
**Mulai:** 2026-12-16
**Selesai:** 2026-12-16

## 🎯 Tujuan (Objective)
- Atas permintaan owner: membuat panduan tertulis bagi semua AI tentang cara menulis kode, cara mencari bug (termasuk bug tersembunyi), dan skala tingkat temuan dari Critical sampai Saran, lalu mendaftarkannya di `AGENTS.md`.

## 📋 Task List
- [x] Buat `docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md`
- [x] Tambah pointer wajib-baca di `AGENTS.md` §0 butir 1
- [x] Catat di tracker + `INDEX_TRACKER.md`
- [x] Tambah §9 Review Adversarial ("coba rusak kode ini") atas persetujuan owner
- [x] Tambah §10 Prompt Siap Salin untuk Owner (A cek bug read-only, B review adversarial, C perbaiki temuan) + penunjuk di header dokumen

## 📂 File yang Dimodifikasi (Modified Files)
- `docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md` → **baru**. Isi: skala tingkat (🚨 DARURAT / 🔴 Fatal / 🟠 Penting / 🟡 Rapikan / ⚪ Saran, sama dengan skala yang dipakai audit 2026-12-16) beserta contoh nyata T-001–T-005, F2, F4, F9, dan CR; urutan kerja + aturan logika; 9 teknik berburu bug; katalog pola bug per kategori; aturan anti-halusinasi; gate verifikasi; format laporan; checklist.
- `AGENTS.md` → §0 butir 1: tambah satu baris pointer ke dokumen 12 (diperbarui dengan menyebut review adversarial §9).
- `docs/agent-context/12_CODE_QUALITY_BUG_HUNTING.md` → tambah §9 Review Adversarial: kapan wajib (uang/kuota, auth, upload R2, data/resource klien, skrip tulis D1/R2 klien, perbaikan 🚨/🔴), cara menjalankan di konteks terpisah, prompt standar, contoh F2/F4; plus satu baris checklist di §8.

## 🐛 Bug & Perbaikan (Bug Tracker)
- Tidak ada perubahan kode aplikasi. Tidak ada dependency baru, bump versi, atau deploy. CHANGELOG sengaja tidak diubah (bukan fitur/bugfix template, sama seperti preseden entri 15).

## 📝 Catatan untuk AI Selanjutnya (Handoff Notes)
- Saat menemukan pola bug baru yang berulang, tambahkan satu baris di tabel §4 dokumen 12 beserta ID temuannya. Jangan menduplikasi checklist OpenCodeReview yang sudah ada di `AGENTS.md` §0.
