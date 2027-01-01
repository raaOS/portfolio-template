# Perbaikan celah provision, checkout, dan reopen QRIS

- **Tanggal:** 2026-12-31
- **Status:** Selesai lokal, versi 1.6.45. Belum commit/deploy.
- **Pemicu:** owner minta eksekusi temuan analisis, setelah cek ulang satu per satu apakah benar atau halusinasi.

## Cek ulang temuan

| Temuan | Hasil cek ulang | Tindakan |
|---|---|---|
| Provision slug belum lunas dianggap demo | Benar. `listPurchasedTemplates` hanya baca `activated`; `[]` juga dipakai saat query gagal. Portal/CLI tidak menolak order hidup. | Diperbaiki |
| Turnstile produksi tidak tampil | Benar. Snapshot `https://makeitbetter.my.id/checkout` 2026-12-31 tanpa widget. | Kode: fail-closed jika site key ada tanpa secret. Widget produksi tetap butuh kunci owner. Kedua kunci kosong tetap fail-open supaya checkout tidak mati sebelum kunci dipasang. |
| Bukti palsu / QRIS palsu masuk antrean | Benar sebagai sisa alur semi-otomatis. Aktivasi tetap owner + cek mutasi. | Tidak diubah jadi auto-tolak bukti |
| Reopen mempertahankan `qris_detected_at` | Benar. `cancelOrder`/`reopenOrder` tidak mengosongkan kolom itu. | Diperbaiki |
| Auto-cancel 7 hari selalu `refund_required=1` | Sebagian benar. Setiap `waiting_verification` memang sudah unggah bukti atau kena deteksi QRIS. Kode tidak bisa membedakan bukti palsu dari bukti asli. | Tidak diubah; owner tetap cek mutasi sebelum transfer balik |
| `formElapsedMs` opsional | Benar. Field hilang diloloskan. | Diperbaiki: wajib |
| Origin/Referer hilang diloloskan | Benar, disengaja di `csrf.ts` untuk klien non-browser. | Tidak diubah |
| Kupon late reserve gagal hanya warning | Benar. Menggagalkan aktivasi akan menahan pembeli yang sudah transfer. | Tidak diubah |
| Token di URL + `payment_proof_url` ke pemegang token | Token memang kunci order. Pembeli bertoken perlu URL bukti eksternal. Proxy `/r2/orders/` tetap 404. | Tidak diubah |
| `wizardUrl` di portal loopback tanpa vault | Benar, hanya `127.0.0.1`. | Tidak diubah |
| `allowExpired` / `--force` | Jalur owner yang disengaja. | Tidak diubah |

## Perbaikan

- `assertSlugReadyForProvision` dipanggil di awal `provisionClient` dan onboarding CLI, sebelum resource Cloudflare dibuat.
- `listPurchasedTemplates` melempar error saat D1 owner tidak ada atau query gagal.
- Checkout menolak `formElapsedMs` yang hilang.
- Turnstile fail-closed jika site key terpasang tanpa secret.
- Batal, auto-cancel 7 hari, dan reopen mengosongkan `qris_detected_at`.

## Verifikasi

- Tes terkait 5 file / 111 tes PASS.
- `npx tsc --noEmit` 0 error.
- eslint file `src` tersentuh bersih.
- `npm test` 2041/2043 PASS. `MagazineEditor.test.tsx` timeout di suite penuh, lalu 6/6 PASS saat diulang. `spiral-hero.test.tsx` gagal lama.
- Checkout produksi dicek ulang: widget Turnstile tetap tidak tampil.
- Order tes `ORD-20261226-92AFAF` tidak disentuh.
- Tidak commit, tidak deploy.
