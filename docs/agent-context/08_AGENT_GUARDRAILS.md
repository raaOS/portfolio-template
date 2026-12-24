# 08. Agent Guardrails

**DOKUMEN INI ADALAH RULE KERAS (HARD RULES) UNTUK SEMUA AI AGENT.**

1. **NO FIREBASE:** Dilarang mengimpor, menambah dependensi, atau menaruh env `FIREBASE_*` dalam bentuk apapun. Gunakan D1 dan R2.
2. **NO UI REWRITE:** Dilarang merombak tampilan visual Desktop OS, Window, atau Dock tanpa izin owner. Merapikan/memecah kode file itu diizinkan jika perilaku tetap dan area tersentuh diverifikasi.
3. **PRESERVE FIELDS:** Dilarang menghapus *field* data project lama (seperti `galleryItems`, `narrative`, `order`, dsb) yang masih dibutuhkan untuk merender UI OS.
4. **NO DIRECT DB FROM CLIENT:** Public Template Next.js (client components) dilarang menghubungi D1/R2 secret secara langsung. Semua komunikasi data menggunakan API Endpoint.
5. **ISOLASI CONTEXT:** Bekerjalah pada satu *context* dalam satu waktu (misal: Kerjakan Backend API saja, lalu berhenti. Jangan melompat langsung mengedit Frontend Logic di prompt yang sama).
6. **MANDATORY TRACKER:** Awal sesi baca hanya `docs/tracker/INDEX_TRACKER.md` (index pendek). Jika `docs/tracker/HANDOFF.md` berstatus `jalan` atau `tertunda`, baca handoff itu dan lanjut. Jangan baca `ARSIP_INDEX.md`, seluruh `CHANGELOG.md`, atau semua log. Akhir sesi: satu log di `docs/tracker/logs/`, geser 8 terbaru di index, perbarui handoff.
