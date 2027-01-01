import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicShell } from '@/components/landing/PublicChrome';
import { DEFAULT_SUPPORT_EMAIL } from '@/lib/constants';
import { isStorefrontDeployment } from '@/lib/storefront';

export const metadata: Metadata = {
  title: 'Syarat & Ketentuan',
  description:
    'Syarat & ketentuan pembelian template portfolio Make it Better Studio: harga, pembayaran, aktivasi, pembatalan, dan refund.',
};

/**
 * Halaman S&K (PK5 — rencana v1.3.27). Ditaat sebagai bagian kejujuran
 * penjualan: ditautkan di checkout (persetujuan saat memesan) dan footer
 * email pesanan. Poin refund mengikuti kebijakan yang sudah disetujui owner
 * (docs/operations/support-playbook.md §8) — jangan menjanjikan apa pun di
 * luar poin ini tanpa persetujuan owner.
 *
 * v1.3.80: dipindahkan ke chrome publik bersama (`PublicShell` + `.lp-doc`).
 * Sebelumnya memakai kelas `.landing` / `.landing-nav` / `.landing-doc` dan
 * variabel `--lp-accent` yang TIDAK pernah didefinisikan di CSS mana pun →
 * halaman tampil tanpa gaya dan tautannya nyasar.
 */
export default function SyaratKetentuanPage() {
  if (!isStorefrontDeployment()) notFound();

  return (
    <PublicShell>
      <div className="lp-doc">
        <p className="lp-eyebrow">Legal</p>
        <h1 className="lp-title">Syarat &amp; Ketentuan</h1>
        <p className="lp-lead">
          Berlaku sejak 8 Oktober 2026 — Make it Better Studio ·{' '}
          <a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a>
        </p>

        <h2>1. Tentang layanan</h2>
        <p>
          Make it Better Studio (&ldquo;kami&rdquo;) menyediakan layanan{' '}
          <strong>managed service</strong> website portfolio: Anda memperoleh lisensi
          pemakaian website siap pakai beserta akses panel admin mandiri, sementara{' '}
          <em>source code</em> template tetap menjadi milik kami. Setup, pembuatan akun
          email dan akun Cloudflare untuk website Anda, serta deployment ke Cloudflare kami
          kerjakan penuh. Kontak resmi kami: <a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a>.
        </p>

        <h2>2. Harga &amp; pemesanan</h2>
        <ul>
          <li>
            Harga tampil di halaman jualan dan checkout, dan dapat berubah sewaktu-waktu.
            Nominal pesanan Anda terkunci sejak pesanan dibuat.
          </li>
          <li>
            Setelah formulir checkout dikirim, Anda menerima halaman pesanan berisi nominal
            pembayaran (termasuk kode unik bila ada) beserta instruksi QRIS atau transfer
            bank sesuai nominal tersebut.
          </li>
          <li>
            Pesanan yang tidak dibayar dalam 12 jam akan kedaluwarsa. Jika pembayaran sudah
            terdeteksi atau bukti sudah masuk, pesanan yang belum selesai diverifikasi dalam
            7 hari akan dibatalkan otomatis.
          </li>
        </ul>

        <h2>3. Verifikasi &amp; aktivasi</h2>
        <ul>
          <li>
            Bukti bayar diverifikasi manual. Setelah pembayaran diverifikasi, website
            diupayakan online paling lambat 1×24 jam kerja. Jika antrean sedang ramai, kami
            mengantrikan Anda dan mengabari lewat WhatsApp.
          </li>
          <li>Akses login Workspace diserahkan lewat WhatsApp setelah website online.</li>
          <li>
            Simpan setiap email dari kami — email yang berisi link halaman pesanan Anda
            adalah akses untuk melihat status kapan saja. Unggah foto bukti hanya jika status belum berubah setelah bayar.
          </li>
        </ul>

        <h2>4. Pembatalan &amp; refund</h2>
        <ul>
          <li>
            <strong>Sebelum aktivasi:</strong> Anda boleh membatalkan kapan saja selama
            status menunggu pembayaran dengan menghubungi kami lewat WhatsApp atau email
            (<a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a>). Sudah bayar tetapi pesanan dibatalkan → uang
            dikembalikan penuh; potongan hanya biaya transfer/QRIS yang benar-benar terpakai
            (jika ada), dengan bukti mutasi.
          </li>
          <li>
            <strong>Dalam 7 hari sejak website online:</strong> refund penuh bila website tidak
            sesuai deskripsi pesanan, atau rusak secara teknis yang tidak berhasil
            diperbaiki dalam 3×24 jam. Jendela 7 hari dihitung sejak email &ldquo;Website Anda
            Sudah Online&rdquo; terkirim (alamat resmi website tercatat di halaman pesanan Anda)
            — pembayaran yang sudah terverifikasi tetapi website belum online tidak
            mengurangi jendela refund Anda.
          </li>
          <li>
            <strong>Lewat 7 hari sejak website online:</strong> tanpa refund uang. Kompensasi
            berupa perbaikan, penyesuaian konten, atau kredit layanan sesuai kasus.
          </li>
          <li>
            <strong>Pelanggaran konten</strong> (melanggar hukum yang berlaku): tanpa refund;
            website dapat dihentikan (disuspend).
          </li>
          <li>
            <strong>SLA respons:</strong> balasan ≤ 1×24 jam pada hari kerja; penyelesaian
            kasus teknis ≤ 3 hari kerja. Refund diproses lewat kanal pembayaran yang Anda
            pakai.
          </li>
        </ul>

        <h2>5. Akses &amp; tanggung jawab</h2>
        <ul>
          <li>
            Setup awal kami urus sepenuhnya: alamat email (alias domain kami yang diteruskan
            ke email owner) dan akun Cloudflare untuk website Anda kami siapkan sendiri, dan
            pemasangan serta perawatan website kami jalankan di akun tersebut — Anda tidak
            perlu membuat akun Cloudflare sendiri. Setelah serah
            terima, Anda memegang kendali penuh atas akses panel admin (kata sandi dapat diganti
            kapan saja), sedangkan akses deploy teknis hanya dipakai untuk pembaruan/perbaikan
            dan dapat Anda cabut kapan saja dari dashboard Cloudflare bila ingin mengelola
            sepenuhnya secara mandiri.
          </li>
          <li>
            Untuk mengunggah foto/video, penyimpanan media (Cloudflare R2) di akun tersebut
            perlu diaktifkan. Cloudflare mensyaratkan verifikasi kartu kredit/debit atau
            PayPal atas nama Anda untuk aktivasi ini, dan kami tidak dapat menyediakan
            metode pembayaran di akun Anda — langkahnya kami pandu lewat tautan khusus,
            tetapi penyelesaian verifikasinya wajib Anda lakukan sendiri. Website tetap
            online tanpa R2; hanya unggah media yang tertunda sampai aktivasi selesai.
          </li>
          <li>
            Anda bertanggung jawab atas seluruh konten (teks, gambar, video) yang Anda
            unggah lewat admin panel.
          </li>
          <li>
            Website tidak boleh dipakai untuk aktivitas yang melanggar hukum; pelanggaran
            dapat berujung penonaktifan tanpa refund (poin 4).
          </li>
        </ul>

        <h2>6. Lisensi pemakaian &amp; source code</h2>
        <p>
          Pembayaran sekali memberi Anda lisensi pemakaian website portfolio beserta panel
          admin untuk 1 website/domain pribadi Anda sendiri. Pembelian paket bundel (2–4
          gaya template) berlaku sebagai opsi ganti tampilan di 1 website yang sama dan tidak
          dapat dipecah, dipindahkan, atau dibagi ke website maupun pihak lain.{' '}
          <em>Source code</em> template tetap menjadi milik Make it Better Studio — Anda
          dilarang menyalin, menjual ulang, atau mendistribusikan ulang template tersebut
          sebagai produk.
        </p>

        <h2>7. Perubahan ketentuan</h2>
        <p>
          Ketentuan ini dapat diperbarui sewaktu-waktu; tanggal berlaku selalu dicantumkan di
          halaman ini. Pesanan yang sudah dibuat mengikuti ketentuan yang berlaku saat
          pemesanan.
        </p>

        <h2>8. Kontak</h2>
        <p>
          Pertanyaan soal ketentuan ini:{' '}
          <a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a>.
        </p>
      </div>
    </PublicShell>
  );
}
