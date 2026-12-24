# Fitur: WhatsApp & Testimoni — Workspace Mobile-First Satu Tangan (v1.6.23)

- **Tanggal:** 2026-12-22
- **Status:** Selesai & terverifikasi lokal — `npx tsc --noEmit` 0 error, `npx eslint` file tersentuh 0 error, unit test PASS. **Belum commit, belum deploy.**
- **Ruang lingkup:** `/workspace/communications/notifications` (app admin "WhatsApp & Testimoni") dan `useAdminTestimonial`.

## Keputusan Owner yang Diikuti

- Arah desain iOS/macOS native (Apple HIG), flat, tanpa hard shadow/gradient ungu; aksen ink `#0D0D10`, lime `#CDF22B`, cobalt `#1E45FB`.
- Satu sumber data: `testimonials` (kontak + pesan + kutipan). Tab "Notifikasi Bar Atas" (`about.islandNotifications`, data mati sejak Dynamic Island dihapus) dibuang dari UI; baris D1 lama tidak disentuh.
- Label admin untuk field tersimpan `notificationText` menjadi **"Kutipan Testimoni"**; field & API tidak berubah.
- Pratinjau publik = simulasi gelembung WhatsApp + kartu Kutipan Testimoni, diturunkan dari draf live (termasuk perubahan belum disimpan), bukan Dynamic Island.
- Simpan eksplisit (tanpa auto-save) dengan dirty bar + guard navigasi.
- Filter `isActive` publik di Canvas/Spatial tidak diubah.

## File yang Ditambahkan

- `src/app/workspace/communications/notifications/components/workspace/workspace.css` — stylesheet global berprefiks `.wsw-*` (termasuk gaya untuk overlay yang diportal ke `document.body`).
- `src/app/workspace/communications/notifications/components/workspace/types.ts` — tipe `DraftTestimonial`, helper avatar/inisial & `normalizeMessage`.
- `src/app/workspace/communications/notifications/components/workspace/useIsMobile.ts` — media query `(max-width: 768px)`.
- `src/app/workspace/communications/notifications/components/workspace/useVisualViewport.ts` — pembacaan `window.visualViewport` + gaya overlay mengikuti keyboard.
- `src/app/workspace/communications/notifications/components/workspace/Overlay.tsx` — portal overlay: sheet mobile / dialog desktop / drawer info / layar penuh pratinjau, Escape + focus trap + restore.
- `src/app/workspace/communications/notifications/components/workspace/ContactList.tsx` — rail daftar kontak (cari, chip Semua/Aktif/Draf, tombol Baru, FAB mobile).
- `src/app/workspace/communications/notifications/components/workspace/ChatPane.tsx` — panel chat desktop / layar chat mobile, header 52–56px, menu `⋯` (Pratinjau/Duplikat/Hapus).
- `src/app/workspace/communications/notifications/components/workspace/MessageBubble.tsx` + `MediaPreview.tsx` — gelembung WhatsApp (teks/gambar/video/kartu project) + pil aksi hover.
- `src/app/workspace/communications/notifications/components/workspace/Composer.tsx` — composer `[+] [Saya ⇄] [textarea] [↑]` + dirty bar.
- `src/app/workspace/communications/notifications/components/workspace/AddSheet.tsx` — sheet `+`: Gambar (via `AdminFileUpload`), Link Project, Generate dengan AI.
- `src/app/workspace/communications/notifications/components/workspace/BubbleEditSheet.tsx` — sheet "Edit pesan" (pengirim, teks, hapus).
- `src/app/workspace/communications/notifications/components/workspace/InfoSheet.tsx` — Info kontak: Nama, Aktif switch, Kutipan Testimoni + counter, Link Project, Hapus.
- `src/app/workspace/communications/notifications/components/workspace/NewContactSheet.tsx` — sheet kontak baru (nama → Mulai Chat).
- `src/app/workspace/communications/notifications/components/workspace/PreviewOverlay.tsx` — Pratinjau Tampilan Publik (segmented WhatsApp / Kutipan).

## File yang Diubah

- `src/app/workspace/communications/notifications/AdminTestimonialClient.tsx` — orkestrator baru: auth gate, seleksi `{kind:'new'}|{kind:'existing',id}|null`, baseline/draft, dirty + `useSaveBar`, simpan eksplisit, duplikat draf lokal, hapus + pilih berikutnya, guard buang perubahan, tinggi mobile via `visualViewport`, auto-select desktop, generate AI, hapus gambar R2.
- `src/app/workspace/communications/notifications/page.tsx` — route disederhanakan (auth guard + client full-height).
- `src/app/workspace/desktop/panels/NotificationsPanel.tsx` — wrapper full-height untuk `AdminTestimonialClient`.
- `src/app/workspace/desktop/WindowContentRenderer.tsx` — `'notifications'` ditambahkan ke `FULLBLEED_APPS`.
- `src/app/workspace/desktop/registry.ts` — label app menjadi `'WhatsApp & Testimoni'`.
- `src/app/workspace/desktop/registry.test.ts` — daftar app disesuaikan dengan registry.
- `src/app/workspace/hooks/useAdminTestimonial.ts` — `createTestimonial` mengembalikan `Testimonial | null`, `updateTestimonial`/`deleteTestimonial` mengembalikan boolean; copy konfirmasi/error dilokalkan.
- `src/app/workspace/components/AdminFileUpload.tsx` — prop `buttonLabel` opsional untuk tombol pilih gambar di AddSheet (perubahan lain di file ini sudah ada sebelumnya dari kerja lain).
- `src/lib/constants.ts` — `APP_VERSION` `1.6.22` → `1.6.23`.

## File yang Dihapus (setelah grep memastikan tidak ada pemanggil lain)

- `src/app/workspace/communications/notifications/components/AIGenerator.tsx`
- `src/app/workspace/communications/notifications/components/ChatEditor.tsx`
- `src/app/workspace/communications/notifications/components/TestimonialCard.tsx`
- `src/app/workspace/communications/components/NotificationsManager.tsx`
- `src/app/workspace/communications/components/notification-manager/ConversationManagerRow.tsx`
- `src/app/workspace/communications/components/notification-manager/NotificationFormRow.tsx`

## Perilaku Kunci

- Overlay diportal ke `document.body` dengan `WorkspaceOverlay`; konten overlay di-mount ulang per buka (`if (!open) return null`) agar state lokal reset tanpa effect setState (lolos aturan React Compiler eslint).
- Pratinjau, kartu kutipan, dan daftar memakai `draft` yang sama.
- Mobile: target sentuh ≥44px (back/info/menu/+/switch-pengirim/send/FAB 56px), input/textarea 16px, composer `env(safe-area-inset-bottom)`, daftar padding bawah 96px, tinggi root mengikuti `visualViewport`; switch punya area sentuh diperluas (`::after`) tanpa mengubah track 46×28.
- Konfirmasi buang perubahan saat: tombol kembali, ganti kontak, dan navigasi aplikasi (memakai `useConfirm` + `useWorkspaceNavigationGuard`).
- Hapus gambar gelembung: konfirmasi → `DELETE /api/admin/upload?path=...` dengan CSRF → hapus pesan dari draf; batal/gagal tidak mengubah draf.

## Verifikasi

- `npx vitest run src/app/workspace/desktop/registry.test.ts src/lib/constants.test.ts src/components/admin/canvas-editor/__tests__/CanvasEditor.test.tsx` — PASS.
- `npx tsc --noEmit` — 0 error.
- `npx eslint` pada seluruh file yang ditambah/diubah — 0 error.
- Browser (sesi login owner di browser, **tanpa** menekan Simpan/Hapus/AI/upload agar data produksi tidak berubah):
  - Desktop 1920×1080: rail 288px + chat 1396px, header chat, bubbles + shadow, menu `⋯` → Pratinjau (tab WhatsApp & Kutipan), Info drawer, sheet Edit pesan, sheet `+` + form Generate dengan AI, sheet kontak baru.
  - Mobile 390×844: daftar 8 kontak baris 72px, chip Semua/Aktif/Draf (Draf → empty state dengan reset), FAB 56px, layar chat header 52px, semua target sentuh 44px (`back`, `info`, `menu`, `+`, `toggle pengirim`, `send`), textarea 16px, Info sheet layar penuh, Pratinjau layar penuh, dirty bar `Perubahan belum disimpan`, konfirmasi "Buang perubahan yang belum disimpan?" → kembali ke daftar 8 kontak (draf baru Budi tidak tersimpan, tidak ada request tulis API; hanya `/api/auth/check-auth`).
  - Console error: 0.
- File sementara verifikasi `.tmp/make-verify-token.cjs` dan `.tmp/ui-verify-token.txt` sudah dihapus.
