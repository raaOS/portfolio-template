# Log Pekerjaan — Rombak Total Dropdown Pilihan & Menu Buka-Tutup ke `SmoothSelect` Anti-Slop (v1.6.4)

- **Tanggal:** 2026-12-17
- **Status:** 🟢 Completed (terverifikasi lokal — belum deploy)
- **Versi:** `1.6.4`

## Ringkasan Permintaan User
User menyoroti dropdown `<select>` native (contoh: pilihan `Bobot: Regular (400)` di Inspector Majalah) yang kaku dan terlihat buruk/AI-slop, serta meminta agar seluruh komponen pilihan/dropdown/accordion di project diperbaiki menjadi beranimasi smooth saat buka-tutup dan saat berpindah dari satu pilihan ke pilihan lain sesuai ketentuan desain Minimal Brutalism.

## Audit & Perubahan Terverifikasi
- Pemindaian seluruh `src/` menemukan **27 `<select>` native** dan **2 menu `<details>` kaku** di 17 file aplikasi. Setelah perombakan, jumlah `<select>` native di `src/` terverifikasi **`0`**.
- **Komponen Baru / Ditingkatkan:**
  - `src/components/ui/SmoothSelect.tsx` (+ re-export di `src/components/admin/magazine-editor/SmoothSelect.tsx`): WAI-ARIA Combobox dengan animasi buka/tutup `AnimatePresence` (`opacity + translateY + scale`, auto-flip atas/bawah bila dekat tepi bawah layar), pil sorotan `#CDF22B` ber-border `#0D0D10` yang meluncur mulus (`motion/react` `LayoutGroup` + `layoutId` spring) saat hover maupun navigasi keyboard (`ArrowUp/Down`, `Home/End`, `Enter`, `Escape`), dan menghormati `prefers-reduced-motion`.
  - `src/components/ui/SmoothActionMenu.tsx`: Menggantikan `<details>` tanpa animasi pada tombol `Aksi lain` di `MagazineEditor.tsx` dan `Reset` di `CanvasEditor.tsx` dengan animasi buka/tutup halus + sliding highlight pill.
- **File yang Diperbarui:**
  1. `src/components/admin/magazine-editor/Inspector.tsx` (10 `<select>` → `SmoothSelect`)
  2. `src/components/admin/magazine-editor/MagazineEditor.tsx` (Zoom `<select>` → `SmoothSelect`, menu `<details>` → `SmoothActionMenu`)
  3. `src/components/admin/canvas-editor/CanvasEditor.tsx` (menu Reset `<details>` → `SmoothActionMenu`)
  4. `src/app/workspace/desktop/AdminDesktopShell.tsx` & `src/app/workspace/desktop/admin-desktop.css` (menambahkan sliding highlight pill `#CDF22B` & border tegas `#0D0D10` tanpa shadow pada dropdown `Template`)
  5. `src/app/(site)/projects/_components/ProjectsFinderHeader.tsx` (`AnimatePresence` + sliding highlight pill pada dropdown Filter kategori)
  6. `src/app/workspace/desktop/panels/CouponsPanel.tsx` (`Jenis diskon`)
  7. `src/app/workspace/desktop/panels/OrdersPanel.tsx` (`Filter status order`)
  8. `src/app/workspace/content/components/ProfessionalSectionForm.tsx` (`Status ketersediaan`)
  9. `src/app/workspace/content/components/SkillEditor.tsx` (`Level keahlian`)
  10. `src/app/workspace/content/components/LabelsManager.tsx` (`Warna label`)
  11. `src/app/workspace/communications/notifications/components/AIGenerator.tsx` (`Jumlah pesan AI` + cegah `overflow-hidden` memotong menu)
  12. `src/app/workspace/communications/notifications/components/ChatEditor.tsx` (2 pemilih project)
  13. `src/app/workspace/communications/notifications/AdminTestimonialClient.tsx` (`Link ke Project`)
  14. `src/app/workspace/projects/event-pages/components/EventPageBasicsForm.tsx` (`Folder Explorer` & `Status`)
  15. `src/app/workspace/projects/event-pages/components/EventPageMediaPicker.tsx` (`Cover`)
  16. `src/app/workspace/projects/explorer/components/MoveDialog.tsx` (`Folder tujuan`)
  17. `src/components/admin/about/DesignPhilosophyForm.tsx` (`Warna` & `Icon` + perbaikan `transitionEnd: { overflow: 'visible' }` dan rotasi chevron halus pada accordion Phase agar tidak memotong dropdown)
  18. `src/components/admin/project-form/components/AIContentSection.tsx` & `AIViralSection.tsx` (`Gaya Bahasa`)
- **Unit Tests:**
  - `src/components/ui/__tests__/SmoothSelect.test.tsx` (baru)
  - `src/components/admin/magazine-editor/__tests__/MagazineEditor.test.tsx`
  - `src/components/admin/canvas-editor/__tests__/CanvasEditor.test.tsx`
