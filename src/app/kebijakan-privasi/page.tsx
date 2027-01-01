import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicShell } from '@/components/landing/PublicChrome';
import { DEFAULT_SUPPORT_EMAIL } from '@/lib/constants';
import { isStorefrontDeployment } from '@/lib/storefront';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi',
  description:
    'Kebijakan privasi Make it Better Studio: data apa yang dikumpulkan saat membeli template dan memakai website, bagaimana dan untuk apa digunakan.',
};

/**
 * Halaman Kebijakan Privasi (PK5 — rencana v1.3.27). Ditautkan di checkout
 * dan footer email pesanan. Ditulis jujur mengikuti alur produk yang ada
 * (Cloudflare D1/R2, verifikasi manual, Resend untuk email, WhatsApp untuk
 * serah-terima akses) — jika alur berubah, perbarui juga halaman ini.
 *
 * v1.3.80: dipindahkan ke chrome publik bersama (`PublicShell` + `.lp-doc`).
 * Kelas `.landing*` dan variabel `--lp-accent`/`--lp-muted` lama tidak pernah
 * didefinisikan di CSS mana pun → halaman tidak bergaya.
 */
export default function KebijakanPrivasiPage() {
  if (!isStorefrontDeployment()) notFound();

  return (
    <PublicShell>
      <div className="lp-doc">
        <p className="lp-eyebrow">Legal</p>
        <h1 className="lp-title">Kebijakan Privasi</h1>
        <p className="lp-lead">
          Berlaku sejak 8 Oktober 2026 — Make it Better Studio ·{' '}
          <a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a>
        </p>

        <h2>1. Siapa yang memegang data Anda</h2>
        <p>
          Make it Better Studio (&ldquo;kami&rdquo;) yang bertindak sebagai penjual template
          dan penyelenggara website Anda. Pertanyaan soal data pribadi:{' '}
          <a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a>.
        </p>

        <h2>2. Data yang kami kumpulkan</h2>
        <ul>
          <li>
            <strong>Data pesanan:</strong> nama, email, nomor WhatsApp, slug/alamat website
            yang Anda pilih, order ID, nominal, dan status pesanan.
          </li>
          <li>
            <strong>Bukti pembayaran:</strong> gambar yang Anda unggah di halaman pesanan,
            disimpan sebagai dokumen pendukung verifikasi.
          </li>
          <li>
            <strong>Setup akun Cloudflare &amp; aktivasi R2:</strong> alamat email dan akun
            Cloudflare untuk website Anda dibuatkan oleh owner kami (Anda tidak menyerahkan
            Account ID maupun API token). Alamat email klien memakai alias domain kami
            (<code>cf-&lt;slug&gt;@makeitbetter.my.id</code>) yang diteruskan ke email owner.
            Anda hanya mengaktifkan penyimpanan media (R2) sendiri lewat wizard{' '}
            <code>?onboard=</code> karena Cloudflare mewajibkan verifikasi kartu/PayPal atas
            nama pemilik akun.
          </li>
          <li>
            <strong>Konten website Anda</strong> (teks, gambar, video, chat/komentar) yang
            dikelola lewat admin panel atau dikirim pengunjung — disimpan agar website Anda
            tampil.
          </li>
          <li>
            <strong>Log audit, pembatas laju, &amp; catatan kunjungan:</strong> alamat IP
            dan <em>user-agent</em> dicatat dalam log audit keamanan (dipangkas otomatis
            setelah 90 hari atau maksimal 1.000 entri) serta pembatas laju (<em>rate limiter</em>)
            untuk mencegah penyalahgunaan, ditambah statistik kunjungan dasar halaman.
          </li>
          <li>
            <strong>Penyimpanan lokal browser (<code>localStorage</code> / <code>sessionStorage</code>):</strong>{' '}
            digunakan pada situs untuk menyimpan ID pengunjung obrolan (chat) dan nama
            pengirim komentar agar sesi interaksi tetap tersambung.
          </li>
        </ul>

        <h2>3. Untuk apa data dipakai</h2>
        <ul>
          <li>Memproses pesanan, verifikasi pembayaran, dan mengirim bukti/struk pesanan.</li>
          <li>
            Komunikasi terkait pesanan (email notifikasi dan WhatsApp untuk serah-terima
            akses serta kabar status).
          </li>
          <li>Setup, operasi, dan perbaikan website Anda.</li>
          <li>Keamanan dan pencegahan penyalahgunaan (mis. pembatasan upaya masuk).</li>
        </ul>

        <h2>4. Di mana data disimpan</h2>
        <p>
          Data pesanan dan bukti pembayaran Anda disimpan di basis data Cloudflare D1 dan
          penyimpanan R2 milik <strong>Make it Better Studio</strong> (bukan di database atau
          panel admin website klien). Konten website Anda (proyek, profil, komentar/chat,
          serta media bila R2 diaktifkan) disimpan dan dijalankan pada infrastruktur
          Cloudflare (Workers, D1, dan R2) di akun Cloudflare yang disiapkan untuk website
          Anda.
        </p>

        <h2>5. Pembayaran</h2>
        <p>
          Pembayaran diproses lewat QRIS atau transfer bank yang Anda pilih. Kami tidak
          menyimpan data kartu pembayaran. Bukti bayar yang Anda unggah hanya dipakai untuk
          verifikasi pesanan Anda.
        </p>

        <h2>6. Pembagian ke pihak ketiga (Sub-prosesor)</h2>
        <p>
          Kami tidak menjual atau menyewakan data Anda. Data hanya diproses melalui
          sub-prosesor berikut seperlunya untuk menjalankan layanan (atau bila diwajibkan
          hukum yang berlaku):
        </p>
        <ul>
          <li>
            <strong>Cloudflare</strong> — komputasi (Workers), basis data (D1), dan
            penyimpanan media (R2).
          </li>
          <li>
            <strong>Resend</strong> — pengiriman email notifikasi pesanan serta tautan reset
            password admin (bila diaktifkan).
          </li>
          <li>
            <strong>Telegram</strong> — notifikasi operasional internal ke admin studio
            untuk verifikasi pesanan dan aktivasi.
          </li>
          <li>
            <strong>WhatsApp</strong> — komunikasi serah-terima akses dan bantuan pelanggan.
          </li>
          <li>
            <strong>Penyedia AI</strong> — opsional, hanya dipakai bila fitur asisten AI
            diaktifkan di website Anda.
          </li>
        </ul>

        <h2>7. Testimoni &amp; publikasi</h2>
        <p>
          Nama atau kutipan Anda hanya kami tampilkan publik (misalnya testimoni) bila Anda
          memberi izin secara terpisah.
        </p>

        <h2>8. Cookies</h2>
        <p>
          Situs ini memakai cookie teknis untuk keamanan sesi (login admin dan proteksi
          permintaan). Kami tidak memakai cookie iklan pihak ketiga.
        </p>

        <h2>9. Retensi &amp; hak Anda</h2>
        <p>
          Data chat dan komentar pada website disimpan selama website aktif atau sampai
          Anda/pengirim meminta penghapusannya. Log audit keamanan dipangkas setelah 90 hari
          atau maksimal 1.000 entri. Anda berhak meminta akses, koreksi, atau penghapusan
          data (termasuk data pesanan maupun konten/chat/komentar) melalui kontak resmi{' '}
          <a href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>{DEFAULT_SUPPORT_EMAIL}</a> — kami memproses
          permintaan dalam waktu wajar. Penghapusan website berarti konten dan data di
          deployment tersebut ikut dihapus.
        </p>

        <h2>10. Perubahan kebijakan</h2>
        <p>
          Kebijakan ini dapat diperbarui sewaktu-waktu; tanggal berlaku selalu dicantumkan di
          halaman ini.
        </p>
      </div>
    </PublicShell>
  );
}
