# Selaraskan dokumen + tiket aktivasi ke alur deploy Opsi A (2027-01-02)

## Ringkasan
Owner minta dokumentasi dan logika mengikuti alur baru. SOP hidup, aturan AI, tiket Telegram, dan copy Peta Bisnis/Pesanan diselaraskan. Portal laptop tetap untuk grant template, status, domain, dan cadangan.

## Kode
- `activateOrder()` sekarang mengirim kartu Langkah 1 Opsi A (`buildPostActivationDeployCard`) baik dari panel maupun Telegram. Tiket lama 6 langkah portal dihapus.
- Webhook Telegram tidak lagi mengirim kartu kedua setelah aktivasi, supaya tidak dobel.
- Import dinamis `deployFlow` dari `orderService` menghindari siklus modul.
- Pesan panel: "Menunggu deploy dari Telegram".
- Peta Bisnis fase onboarding/R2 menunjuk Telegram + GitHub Actions. Kotak SISTEM · 3 diganti dari “tiket kerja onboarding” menjadi “kartu deploy Telegram”.

## Dokumen
Diperbarui: `BENGKEL_HANDOFF.md`, `PANDUAN_UNTUK_KAMU_OWNER.md`, `PANDUAN_KELOLA_DARI_HP.md` (ditulis ulang; form GitHub manual + artifact dicabut), `GLADI_RESIK_KLIEN_PERDANA.md`, `CLIENT_OPERATIONS.md`, `support-playbook.md`, `AGENTS.md`, `AGENTS_LENGKAP.md`, `00_PRD_PRODUCT.md`, `01_CURRENT_REPO_CONTEXT.md`, `04_ENDPOINT_CONTRACT.md`, `env-inventory.md`, `.env.example`, `README.md`.

## Verifikasi
- `npx vitest run` 4 file / 102 tes lulus (`orderService`, `deployFlow`, webhook Telegram, admin orders).
- `npx tsc --noEmit` 0 error.
- ESLint file tersentuh 0 error.
- Browser lokal setelah owner login: Peta Bisnis FASE 2 SISTEM · 3 menulis “kartu deploy Telegram”; FASE 3 menulis Telegram + form PIN + GitHub Actions; Peta Aset Owner menulis Antrean Deploy. Panel Order filter Aktif: order yang sudah online menampilkan URL; order aktif tanpa `site_url` menampilkan “Menunggu deploy dari Telegram — website belum online.”
- Commit `cfa1dc8` dan deploy situs owner dicatat di [`deploy_selaras_opsi_a_2027_01_02.md`](deploy_selaras_opsi_a_2027_01_02.md).
