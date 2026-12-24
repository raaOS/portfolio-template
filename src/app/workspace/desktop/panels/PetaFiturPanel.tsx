'use client';

// ═══════════════════════════════════════════════════════════════════
// PetaFiturPanel — referensi read-only: app CRUD mana yang kontennya
// ditampilkan template mana. Pasangan dari filter `templateScope`
// (registry admin) — jawaban atas "CRUD ini punya template mana?".
// Sumber kebenaran: audit konten CRUD 2026-11-15 (log tracker).
// ═══════════════════════════════════════════════════════════════════
import { Check, Minus } from 'lucide-react';

type TemplateKey = 'os-desktop' | 'infinite-canvas' | 'spatial-gallery' | 'leafthrough';

interface PetaRow {
  app: string;
  zona: string;
  /** Konten yang dikelola, diringkas */
  konten: string;
  os: boolean;
  canvas: boolean;
  spatial: boolean;
  leafthrough: boolean;
  catatan?: string;
}

const TEMPLATES: { key: TemplateKey; label: string }[] = [
  { key: 'os-desktop', label: 'macOS' },
  { key: 'infinite-canvas', label: 'Canvas' },
  { key: 'spatial-gallery', label: 'Spatial' },
  { key: 'leafthrough', label: 'Majalah' },
];

const ROWS: PetaRow[] = [
  { app: 'Showcase', zona: 'Konten & Berkas', konten: 'Showcase + media + detail (narasi, galeri, komentar)', os: true, canvas: true, spatial: true, leafthrough: true },
  { app: 'About Me → Bio & Status', zona: 'Konten & Berkas', konten: 'Identitas, avatar, status ketersediaan, motto, bio', os: true, canvas: true, spatial: true, leafthrough: true },
  { app: 'About Me → Pengalaman & CV', zona: 'Konten & Berkas', konten: 'Riwayat kerja / CV', os: true, canvas: true, spatial: true, leafthrough: true },
  { app: 'About Me → Keahlian', zona: 'Konten & Berkas', konten: 'Hard skills & soft skills', os: true, canvas: true, spatial: true, leafthrough: true },
  { app: 'About Me → Cara Kerja', zona: 'Konten & Berkas', konten: 'Tahapan proses kerja (opsional, bisa disembunyikan)', os: true, canvas: true, spatial: false, leafthrough: false },
  { app: 'About Me → Galeri Foto', zona: 'Konten & Berkas', konten: 'Galeri foto pribadi editorial masonry + lightbox (opsional)', os: true, canvas: true, spatial: true, leafthrough: false },
  { app: 'Loader Animasi', zona: 'Tampilan', konten: 'Loader boot homepage', os: true, canvas: true, spatial: true, leafthrough: true },
  { app: 'WhatsApp & Notif', zona: 'Komunikasi', konten: 'Testimoni klien (+ pengaturan WA/notifikasi)', os: true, canvas: true, spatial: true, leafthrough: true, catatan: 'Testimoni: chat di macOS, list di Canvas, Spatial & Majalah' },
  { app: 'Info Kontak', zona: 'Komunikasi', konten: 'Email, telepon, alamat, sosmed + chat visitor', os: true, canvas: true, spatial: true, leafthrough: true },
  { app: 'Desktop → Wallpaper', zona: 'Tampilan', konten: 'Wallpaper desktop (macOS) + Objek 3D tengah (Spatial)', os: true, canvas: false, spatial: true, leafthrough: false, catatan: 'Split: Canvas & Majalah tidak memakai keduanya' },
  { app: 'Desktop → Tata Letak Desktop', zona: 'Tampilan', konten: 'Live studio posisi/ukuran/tumpukan ikon Showcase, catatan tempel, & jendela About Me di desktop macOS', os: true, canvas: false, spatial: false, leafthrough: false },
  { app: 'Desktop → Dock', zona: 'Tampilan', konten: 'Ikon, label, sembunyikan dock', os: true, canvas: false, spatial: false, leafthrough: false, catatan: 'Eksklusif macOS (keputusan owner)' },
  { app: 'Desktop → Catatan Tempel', zona: 'Tampilan', konten: 'Sticky notes di desktop macOS', os: true, canvas: false, spatial: false, leafthrough: false },
  { app: 'Folder Project', zona: 'Konten & Berkas', konten: 'Folder & berkas proyek (gambar & PDF interaktif + Mode Buku)', os: true, canvas: false, spatial: false, leafthrough: false },
  { app: 'Feedback', zona: 'Komunikasi', konten: 'Feedback exit-intent pengunjung', os: true, canvas: false, spatial: false, leafthrough: false },
];

function Cell({ ok }: { ok: boolean }) {
  return ok ? (
    <Check className="mx-auto h-4 w-4 text-emerald-600" aria-label="tampil" />
  ) : (
    <Minus className="mx-auto h-4 w-4 text-gray-300" aria-label="tidak tampil" />
  );
}

export default function PetaFiturPanel() {
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-1 text-sm">
      <p className="text-xs leading-relaxed text-gray-500">
        Peta ini menunjukkan <strong>app CRUD mana yang kontennya benar-benar tampil di
        template mana</strong>. Workspace otomatis menyembunyikan app yang tidak
        relevan untuk template aktif deployment ini (filter
        <code className="mx-1 rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px]">templateScope</code>),
        dan datanya tetap aman: mengganti template tidak pernah kehilangan konten.
      </p>

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full min-w-[620px] border-collapse text-left text-xs">
          <thead>
            <tr className="bg-gray-50 text-[10px] uppercase tracking-wide text-gray-500">
              <th className="px-3 py-2 font-semibold">App CRUD</th>
              <th className="px-3 py-2 font-semibold">Konten yang dikelola</th>
              {TEMPLATES.map((t) => (
                <th key={t.key} className="px-2 py-2 text-center font-semibold">
                  {t.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.app} className="border-t border-gray-100 align-top">
                <td className="px-3 py-2">
                  <div className="font-semibold text-gray-800">{row.app}</div>
                  <div className="text-[10px] text-gray-400">{row.zona}</div>
                </td>
                <td className="px-3 py-2 text-gray-600">
                  {row.konten}
                  {row.catatan && (
                    <div className="mt-0.5 text-[10px] italic text-amber-600">{row.catatan}</div>
                  )}
                </td>
                <td className="px-2 py-2 text-center"><Cell ok={row.os} /></td>
                <td className="px-2 py-2 text-center"><Cell ok={row.canvas} /></td>
                <td className="px-2 py-2 text-center"><Cell ok={row.spatial} /></td>
                <td className="px-2 py-2 text-center"><Cell ok={row.leafthrough} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] leading-relaxed text-gray-400">
        Fitur khas macOS (Explorer, wallpaper, musik, Spotlight, dll.) tidak diporting ke
        template lain — keputusan owner 2026-11-15. Detail audit:{' '}
        <code className="font-mono text-[10px]">docs/tracker/logs/fitur_penyamaan_konten_template_2026_11_15.md</code>.
      </p>
    </div>
  );
}
