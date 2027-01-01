# 01. Current Repo Context

## Arsitektur Repo
Repositori ini adalah **Next.js App Router** (React 19, Next.js 16.2.x, TailwindCSS 3).

## Target Platform
Target produk V6 adalah **full Cloudflare**, bukan Vercel:
- Cloudflare Pages/Workers untuk hosting aplikasi/API.
- Cloudflare D1 sebagai source of truth data relasional — satu deployment berisi data satu klien (isolasinya ditandai `site_id`).
- Cloudflare R2 sebagai storage media.
- Jangan menambah desain baru yang bergantung pada Vercel project, Vercel Functions, atau quota Vercel.
- Jika menemukan referensi Vercel di kode/dokumen, perlakukan sebagai legacy/migration debt kecuali pengguna secara eksplisit meminta kompatibilitas sementara.

## Batasan Perubahan
Tidak ada daftar file yang haram dipecah (keputusan owner 2026-12-25). Refactor boleh jika tugas membutuhkannya, tanpa mengubah perilaku tanpa izin, dengan tes area tersentuh. Detail: `AGENTS.md` §5.
Tampilan visual shell OS tidak di-redesign tanpa izin owner.

## Status Firebase
Firebase **SUDAH TIDAK DIPAKAI**. Sistem database sepenuhnya bergantung pada Cloudflare D1 (terstruktur) dan Cloudflare R2 (media). 
Semua *leftover* atau *legacy codebase* terkait Firebase harus diabaikan atau dihapus.

## Status Produk Managed Service
Konsep terkunci: **1 klien = 1 akun Cloudflare milik klien = 1 deployment** (onboarding klien baru lewat Telegram + form `/deploy-klien` + GitHub Actions). `site_id` dan `siteSlug` tetap dipakai sebagai penanda scope data di D1/R2. Klien self-service lewat `/workspace` di situsnya sendiri; kapasitas dibedakan lewat quota site dan feature flags. Tidak ada platform multi-site di satu akun dan tidak ada Master Dashboard multi-klien. Portal lokal tetap untuk grant template, status, domain, dan cadangan.
