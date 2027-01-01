# Uji live Opsi A — order uji `uji-bot-deploy` (2027-01-02)

## Ringkasan
Uji end-to-end produksi: form ber-PIN → 5 izin token akun gladi → GitHub Actions → callback online → serah terima sekali baca. Akun produksi owner tidak dipakai. Domain uji `makeitbatter.my.id` dan Worker `gladi-2026-10-24` tetap hidup.

## Temuan PIN
- Percobaan PIN `2101` ditolak (`401`).
- D1 produksi tidak punya hash `settings/adminPin`, dan Worker secret `ADMIN_PIN` sebelumnya kosong. Form menolak semua PIN karena belum ada PIN terpasang.
- Owner mengisi `ADMIN_PIN` di `.env.local`. Secret didorong ke Worker produksi (`put-worker-secrets --apply --keys=ADMIN_PIN`, 1 ok).

## Hasil uji
- Form submit: HTTP 200, 5 izin OK (R2 sudah aktif), status `dispatched`, tiket sekali pakai hangus.
- GitHub Actions run `#1` (`53180272965`): Success, 3m 43s, commit `6c0fe32`. Peringatan non-blocker: `actions/checkout@v4` dan `actions/setup-node@v4` masih menarget Node 20, runner memaksa Node 24.
- Callback: `dispatched` → `building` → `online`.
- Situs uji: `https://uji-bot-deploy.anaak-setaan.workers.dev` homepage 200, `/api/health` 200 versi 1.6.47.
- Gladi: `https://makeitbatter.my.id` 200. Worker di akun uji: `gladi-2026-10-24`, `uji-bot-deploy`.
- Brankas R2 owner: `client-vault/uji-bot-deploy.enc` HTTP 200.
- Serah terima: HTTP 200, kredensial ada, baca kedua HTTP 410.
- Order `ORD-20270102-UJIBOT` ditandai `is_test = 1` setelah uji. Resource Cloudflare uji tidak dihapus.

## Tidak dikerjakan
- Login `/workspace` situs uji tidak dicek di browser pada sesi ini.
- Resource `uji-bot-deploy` tidak dihapus.
