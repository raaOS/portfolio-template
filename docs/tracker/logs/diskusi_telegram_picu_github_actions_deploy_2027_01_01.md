# Diskusi: bot Telegram memicu GitHub Actions untuk deploy klien

- **Tanggal:** 2027-01-01
- **Status:** Diskusi saja. Kode tidak diubah. Menunggu keputusan owner.
- **Pemicu:** owner tanya apakah bot Telegram bisa menjalankan GitHub Actions untuk langkah 9, sehingga owner tinggal paste API Token + Account ID.

## Fakta yang dicek sesi ini

- Webhook Telegram hari ini hanya kasir: aktivasi/batal/buka kembali, menu owner, tiket kerja. Tidak ada pemanggilan GitHub.
- Workflow `.github/workflows/pengelola-klien.yml` hanya `workflow_dispatch`. Token klien sengaja tidak jadi input karena input tampil di log. Secret yang dipakai: satu `CF_API_TOKEN` untuk semua klien.
- `assertSlugReadyForProvision()` menolak jika D1 owner tidak terkonfigurasi. Workflow tidak mengirim kredensial D1 owner. `getD1ApiConfig()` di `cloud-manager.ts` memakai `CLOUDFLARE_ACCOUNT_ID` dulu — di workflow itu Account ID klien.
- Artifact 7 hari mengunggah seluruh `arsip-klien/` termasuk `config.env`.
- Repo belum punya secret GitHub di Worker produksi (`.env.example` hanya token Telegram).
- Input `workflow_dispatch` GitHub tetap plaintext; `add-mask` tidak menyembunyikan input itu.

## Jawaban

Bisa sebagai remote: bot Telegram memicu Actions, runner yang provision + deploy. Owner tidak cukup hanya paste token di chat Telegram. Token tidak boleh masuk chat, input workflow, D1 owner, atau artifact.

Alur yang aman: akun Cloudflare + token dibuat dulu; token masuk secret GitHub per slug lewat tautan sekali pakai atau UI Secrets; Telegram hanya kirim slug + Account ID + tombol Deploy; bot laporkan progress dari status job.

Workflow wajib diperbaiki dulu: D1 owner terpisah, token per slug, template lengkap, tanpa artifact berisi `config.env`. Jangan deploy dari Worker produksi. Jangan auto-aktivasi.

## Tidak dikerjakan

Tidak ada perubahan kode. Order tes `ORD-20261226-92AFAF` tidak disentuh.
