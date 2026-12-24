# Dokumentasi: SOUL.md (Gaya Berpikir AI) + Keputusan Arsitektur Homepage Single-Page (Belum Diimplementasikan)

- **Tanggal:** 2026-12-24
- **Status:** Selesai untuk dokumentasi (`SOUL.md` + referensi `AGENTS.md` + tracker). Fitur homepage single-page **belum dikerjakan** — keputusan teknis sudah dicatat sebagai handoff.
- **Ruang lingkup:** Panduan agent (docs) + keputusan desain. Tidak mengubah kode runtime, tidak deploy.

## Permintaan Owner

> "jujur aku suka jawaban [kamu] yg tidak harus setuju tapi kasih solusi memberi tau resikonya, kalau bisa reasoning seperti ini aku suka catat di agent.md atau di buat file terpisah, soul.md atau apalah… 5 pertanyaan buat aku, aku serahkan kepadamu yg jawab, aku jago di visual, tapi tidak jago di code struktur dan performance terbaik dan pengalaman ui/ux untuk user memang setiap device memiliki pengalaman berbeda, aku setuju"

## Bagian 1 — Dokumentasi Gaya Berpikir

- `SOUL.md` (baru, root repo) — kontrak gaya berpikir & menjawab AI: bukan ya-man, urutan jawaban (tujuan → diagnosis berbukti → risiko → opsi → rekomendasi → keputusan), checklist device/kondisi (desktop, laptop sentuh, tablet, HP portrait/landscape, WebView, keyboard/SR, reduced-motion, saveData, WebGL gagal, reload/back/deep-link), anti-halusinasi, solusi minimal, kewenangan memutus saat owner menyerahkan keputusan teknis, gaya bahasa laporan.
- `AGENTS.md` — ditambah blok wajib baca `SOUL.md` di §0 setelah aturan Ponytail.
- `docs/tracker/INDEX_TRACKER.md` — entri 228.

## Bagian 2 — Keputusan Arsitektur Homepage Single-Page (Hasil 5 Pertanyaan)

Konteks: owner mengusulkan homepage storefront `/` jadi **satu layar** — hero koridor/stack penuh layar, scroll dipakai untuk menyusuri lorong/demo, section marketing muncul lewat **navbar bawah bentuk pil berisi ikon** (HP: ikon + tooltip nama). Analisis risiko sudah disampaikan dan disetujui owner; 5 pertanyaan didelegasikan kepada AI.

1. **Bentuk panel section:** **overlay sheet di atas hero**, bukan ganti halaman. HP: bottom sheet setinggi ±92dvh dengan sudut atas membulat; desktop: panel window ala macOS (max-width, terpusat). Hero tetap terlihat redup di belakang dan **di-pause** saat panel terbuka. Perlu: fokus trap, Escape/backdrop/X menutup, fokus kembali ke ikon pil, `inert` hero, riwayat `history.pushState` (`/?panel=<id>`) + `popstate` agar tombol Back Android menutup panel, deep-link membuka panel, scroll internal panel dengan `overscroll-behavior: contain`.
2. **Isi pil:** 4 ikon section (**Jaminan** `ShieldCheck`, **Performa** `Gauge`/`Zap`, **Workspace** `LayoutGrid`/`Monitor`, **FAQ** `HelpCircle`) + **tombol CTA "Pesan" terpisah** (acid lime, ikon `ShoppingBag`/`ArrowRight`) menuju `/checkout` agar jalur konversi tidak terkubur. Desktop: ikon + label pendek selalu tampil. HP: ikon saja; bubble label muncul saat ditekan/fokus (bukan `title` native — tidak jalan di sentuh) + judul section di header sheet; indikator aktif jelas; target sentuh ≥44px; `padding-bottom: env(safe-area-inset-bottom)`.
3. **Header atas:** **dipertahankan** (brand, link Fitur/Harga/Cara Pesan ke halaman terpisah, toggle pola Dot/Grid, burger sheet HP). Pil bawah khusus navigasi section homepage + CTA; tidak mengubah halaman `/fitur`, `/harga`, `/cara-pesan`, `/panduan`.
4. **Mode Stack (`MagazineShowcase`) ikut scroll-driven** bersama Spiral. Single-page menghapus konflik scroll-vertikal-untuk-section. Rencana: wheel/touch/swipe vertikal → `MagazineScene.push` untuk Stack, `progress`/travel untuk Spiral (loop via Lenis `infinite: true`, dependency `lenis` sudah ada; storefront `/` belum memasang SmoothScroll global). Tap vs swipe dibedakan ambang gerak (~8px) + blokir klik setelah drag. Drag horizontal & fokus live demo yang ada dipertahankan. Catatan: perubahan ini menyentuh logika yang sudah dites — wajib test ulang.
5. **SEO & deep-link:** semua konten 4 section tetap dirender di DOM (disembunyikan + `inert` saat tertutup, bukan di-mount belakangan) agar teks tetap ada di HTML awal dan panel terbuka instan. Deep-link `/?panel=jaminan|performa|workspace|faq`; Back menutup panel. Halaman `/fitur`, `/harga`, `/cara-pesan` tetap jadi konten terindeks; footer + link internal tetap bisa diakses dari dalam panel FAQ/CTA.

## Risiko yang wajib dijaga saat implementasi nanti

- WebGL di HP: saat ini `SpiralHero` diblokir di lebar ≤820px / tinggi ≤480px; perlu diaktifkan dengan DPR dibatasi (~1.25–1.5), pause render saat panel/demo live terbuka, fallback grid saat WebGL gagal/context-lost; `saveData` & `prefers-reduced-motion` tetap grid + pil (by design).
- iOS Safari: `100dvh`, `env(safe-area-inset-bottom)`, `overscroll-behavior: none`, pull-to-refresh tidak boleh mengganggu, address bar tidak memicu resize berulang.
- `MagazineScene.onWheel` saat ini sengaja mengabaikan wheel vertikal (`if (!isHorizontal) return`) — harus diubah hati-hati tanpa merusak tap-to-focus/live demo.
- `useHomepageGsap` (ScrollTrigger) terikat scroll window — di single-page harus di-scope ke panel atau diganti animasi saat panel dibuka; `StorefrontScrollProgress` tidak relevan di homepage single-page.
- Urutan z-index & state: hero aktif / demo live (`body.mag-live-active`) / panel section / pil tidak boleh saling memicu.
- Landscape HP (tinggi ~390px) perlu mode compact.

## File yang Diubah

- `SOUL.md` — baru.
- `AGENTS.md` — referensi wajib baca `SOUL.md`.
- `docs/tracker/logs/dokumentasi_soul_gaya_berpikir_dan_keputusan_single_page_2026_12_24.md` — log ini.
- `docs/tracker/INDEX_TRACKER.md` — entri 228.
