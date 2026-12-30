# Workspace UI tenang: accordion, tooltip, kelompok menu (2026-12-25)

- **Status:** Kode lokal selesai. Belum commit/deploy. Panel Video Hero tidak diubah.
- **Pemicu:** Owner minta rombak UI Workspace kecuali Video Hero. Detail ramai disembunyikan; yang perlu dibuka-tutup pakai accordion; sisanya tooltip. Contoh: kartu order dan bentuk kupon. Pelajari CRUD macOS (kanvas utama + detail saat dibutuhkan). Logic tidak boleh rusak.

## Keputusan

- Logic fetch/simpan/aktifkan/arsip tidak diubah.
- Peringatan operasional order tetap tampil: batas verifikasi 7 hari, bukti bayar kosong, alasan batal, situs belum online.
- Detail sekunder order masuk accordion **Detail pesanan**.
- Kupon jadi kartu tiket: stub potongan + kode + status; rincian di accordion.
- Menu Sistem Owner: **Operasi** (statistik, log, backup), **Jualan** (harga, pembayaran, order, kupon), **Toko** (peta fitur, video hero, peta bisnis). Urutan app dijaga berurutan karena pengelompokan hanya menggabungkan item bersebelahan.
- Menu Komunikasi: **Pesan**.
- Teks bantuan panel konten/tampilan dipindah ke `title` + `sr-only`.
- Shell OS (kaca, dock, spring) tidak diubah.

## File utama

- `src/components/admin/QuietDisclosure.tsx`
- `src/app/workspace/desktop/registry.ts`
- `src/app/workspace/desktop/panels/OrdersPanel.tsx`
- `src/app/workspace/desktop/panels/CouponsPanel.tsx`
- Panel owner lain + header CRUD konten/tampilan

## Verifikasi

- `tsc --noEmit` 0 error.
- `npm run lint` exit 0.
- Tes tertarget: OrdersPanel, registry, templateScope, HeroVideosPanel lulus.
- `npm test` penuh: 1936/1937; 1 gagal tidak terkait (InfiniteCanvasRenderer timeout/animasi). Diulang file itu: 15/15 lulus. MagazineEditor timeout sebelumnya juga lulus saat diulang.
- Browser MCP tidak tersedia di sesi ini. Playwright tidak bisa masuk Workspace: `/workspace` redirect ke login, `.env.local` tidak berisi sandi plaintext, dan menebak sandi berisiko kunci 3 percobaan. Tampilan login-gated **belum dicek visual**.

## Jangan diulang

- Jangan sembunyikan peringatan aktivasi order.
- Jangan ubah panel Video Hero di pekerjaan UI ini.
- Jangan commit `next-env.d.ts`.
