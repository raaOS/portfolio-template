# Tracker Log: Checkout — Rombak UI/UX ke Konsep Mesin Cetak Struk 1 Kolom (v1.6.7, 2026-12-17)

**Status:** 🟢 Completed (diverifikasi otomatis lokal; verifikasi visual browser menunggu uji langsung owner) — **belum deploy**
**Tanggal:** 2026-12-17

## 🎯 Arah Desain Disetujui Owner

- Terinspirasi video konsep mesin cetak/photo booth (pelat instruksi + panah di atas, celah slot hitam, kertas/strip foto meluncur keluar dari dalam celah).
- **Layout:** Full 1 kolom tengah — celah mesin cetak di atas, seluruh formulir checkout berada di atas lembaran kertas yang meluncur keluar dari celah saat halaman dibuka.
- **Palet:** Minimal Brutalism storefront terkunci (`#FFFFFF` / `#F8F8F6`, `#0D0D10`, Electric Cobalt `#1E45FB`, Acid Lime `#CDF22B`, flat tanpa shadow tebal).

## 🛠️ File yang Dimodifikasi

| File | Perubahan |
|---|---|
| `src/app/checkout/CheckoutForm.tsx` | Rombak struktur JSX menjadi panel mesin cetak 1 kolom tengah: header navigasi + pelat instruksi + LED status (`MENGELUARKAN STRUK…` → `SIAP ISI` / `MENCETAK PESANAN…`) + bezel lubang logam + kertas struk ramping yang meluncur perlahan dari dalam rongga (`-96% → 0%`, durasi `2,6 dtk`, jeda `0,25 dtk`, `prefers-reduced-motion` dihormati), 3 seksi ringkas (daftar template kompak tanpa thumbnail gambar, data pemesan & slug, kupon + ringkasan tagihan + S&K + CTA + barcode & sobekan struk). Seluruh logika quote/checkout/kupon/slug/S&K tidak diubah. |
| `src/app/checkout/checkout.css` | Panel mesin logam utuh membungkus bezel slot aluminium timbul + rongga hitam dalam (`64px`), chute kertas berada di dalam rongga atas (`margin-top: -63px`) dengan rongga kiri-kanan jelas (`max-width: 448px`), efek lengkung kertas di mulut slot (`.checkout-paper-curve`) + bayangan lembut kertas, kontras status slug (`#15803D`/`#DC2626`), dan responsif HP (`<= 600px`). |
| `src/lib/constants.ts` & `CHANGELOG.md` | Bump `APP_VERSION` `1.6.6` → `1.6.7` + entri `[1.6.7]`. |

## ✅ Verifikasi

- `npx tsc --noEmit -p tsconfig.json`: **0 error**.
- `npx eslint src/app/checkout/CheckoutForm.tsx src/app/checkout/page.tsx src/lib/constants.ts`: **0 error**.
- `npx vitest run src/app/checkout src/lib/constants.test.ts`: **3/3 file / 13/13 tes PASS**.
- `unslop-anything detect src/app/checkout`: **0 noticeable / 0 a11y** (3 minor: dot logo brand, LED status nyata, dan label mono footer struk).
- **Belum diverifikasi otomatis:** preview visual browser via Chrome DevTools MCP tidak tersedia di sesi ini — mohon owner cek langsung di `http://localhost:3000/checkout` (desktop & HP).
