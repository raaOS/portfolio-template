# Chart

Stack: Next.js 16.2.x (App Router) + React 19 + TypeScript, Tailwind CSS 3.4
Platforms: web (desktop-first, responsif sampai ponsel); deploy Cloudflare Workers
Visits: on

## Top tasks

1. Mengelola konten situs sendiri dari panel admin bergaya desktop macOS (`/admin`, 4 zona: Konten & Berkas, Sistem, Tampilan, Komunikasi).
2. Menjelajahi portfolio publik sebagai desktop OS interaktif (template `os-desktop`) atau template aktif lain (`landing-bento`, `infinite-canvas`, `spatial-gallery`, `leafthrough`).

## Users and context

Dua audiens: owner/operator yang mengisi konten dari desktop (mouse + keyboard), dan pengunjung publik, sebagian dari ponsel. Pengunjung tidak mencari "fitur"; mereka ingin melihat karya dan menghubungi pemilik.

## Brand

- Color: permukaan monokrom dari token `src/app/globals.css` (`--bg`, `--fg`, `--muted`, `--card-bg`, `--card-border`). Warna aksen berasal dari wallpaper/ikon pilihan pengguna, bukan ungu generatif.
- Type: DM Sans untuk UI/body (`--font-sans`), Six Caps untuk display (`--font-display`), Archivo Black untuk aksen brand storefront (`--font-brand`). Sumber: `src/app/fonts.ts`.
- Keep: bahasa visual Apple HIG — window dengan traffic light, dock dengan magnifikasi, material/blur hanya pada bar dan sheet, animasi spring. Ini identitas produk, bukan tell.
- Style: ios-native, web, 2026-12-10

## Accepted

- glass-everywhere: material/blur disengaja pada menubar, dock, dan sheet bergaya macOS; permukaan konten tetap solid (keputusan owner, 2026-12-10).
- tracked-caps-label: label kecil huruf kapital adalah pola tipografi panel admin yang dipertahankan; tetap kurangi bila labelnya tidak membawa informasi (keputusan owner, 2026-12-10).

## Off limits

- Shell OS (`src/components/os/**`): jangan di-redesign; perilaku window/dock/jelly dilindungi AGENTS.md §3.
- Struktur navigasi admin 4 zona (`src/app/admin/desktop/registry.ts`).
- Teks brand, harga template (Rp199.000), dan alur pembelian/onboarding.
