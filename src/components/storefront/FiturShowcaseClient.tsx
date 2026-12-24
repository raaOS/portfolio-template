'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Check,
  DatabaseBackup,
  FolderKanban,
  Frame,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MessageSquare,
  Monitor,
  Palette,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import { Reveal, RevealGroup, RevealItem, SF_EASE, StorefrontScrollProgress } from './StorefrontMotion';

interface TemplateShowcaseItem {
  id: string;
  name: string;
  tag: string;
  headline: string;
  pitch: string;
  points: string[];
  screenshot: string;
  previewUrl: string;
}

const SHOWCASE_TEMPLATES: TemplateShowcaseItem[] = [
  {
    id: 'os-desktop',
    name: 'OS Desktop',
    tag: 'Paling Populer',
    headline: 'Portofolio serasa membuka komputer Mac.',
    pitch:
      'Pengunjung bisa klik ikon folder karya, geser jendela, baca catatan tempel, hingga memutar musik latar. Cocok buat kamu yang ingin langsung berkesan di 5 detik pertama.',
    points: [
      'Jendela bisa digeser, dibuka bersamaan, dan ditutup seperti desktop sungguhan',
      'Dock aplikasi di bawah layar, catatan tempel, dan pemutar musik bawaan',
      'Wallpaper foto atau video bergerak yang bisa diganti kapan saja',
    ],
    screenshot: '/landing/os-desktop.webp',
    previewUrl: '/preview/os-desktop',
  },
  {
    id: 'infinite-canvas',
    name: 'Infinite Canvas',
    tag: 'Favorit Desainer Visual',
    headline: 'Papan pameran luas tanpa batas layar.',
    pitch:
      'Karya visualmu tersebar rapi di papan yang bebas digeser dan di-zoom ke segala arah. Dilengkapi kartu profil ala polaroid dan filter kategori karya.',
    points: [
      'Bebas atur letak karya di papan langsung lewat editor visual',
      'Kartu profil pop-up lengkap dengan foto atau video profil bergerak',
      'Tetap ringan dan nyaman digeser lewat layar sentuh HP maupun mouse',
    ],
    screenshot: '/landing/infinite-canvas.webp',
    previewUrl: '/preview/infinite-canvas',
  },
  {
    id: 'spatial-gallery',
    name: 'Spatial Gallery',
    tag: 'Pameran 3D',
    headline: 'Galeri karya melingkar dalam ruang 3D.',
    pitch:
      'Seperti masuk ke pameran seni digital. Karya berputar halus mengelilingi pengunjung, bisa diklik untuk melihat detail lengkap, profil, dan tombol kontak.',
    points: [
      'Tampilan galeri silinder 3D yang responsif mengikuti gerakan kursor & sentuhan',
      'Mendukung gambar tajam maupun video bergerak langsung di dinding pameran',
      'Panel profil, keahlian, pengalaman, dan kontak tetap mudah diakses',
    ],
    screenshot: '/landing/spatial-gallery.webp',
    previewUrl: '/preview/spatial-gallery',
  },
  {
    id: 'leafthrough',
    name: 'LeafThrough',
    tag: 'Majalah 3D',
    headline: 'Portofolio berbentuk majalah yang bisa dibalik.',
    pitch:
      'Pengunjung membalik halaman karyamu layaknya majalah cetak betulan. Kamu juga mendapat editor halaman bebas untuk menyusun teks, foto, dan karya sendiri.',
    points: [
      'Susun sendiri tata letak hingga 24 halaman tanpa perlu desainer tambahan',
      'Animasi balik halaman 3D di desktop + mode baca rapi otomatis di HP',
      'Bisa memasukkan teks, foto, kartu proyek, dan info kontak di halaman mana saja',
    ],
    screenshot: '/landing/leafthrough.webp',
    previewUrl: '/preview/leafthrough',
  },
  {
    id: 'depth-scroll',
    name: 'Depth Scroll',
    tag: 'Baru · 12 Variasi',
    headline: 'Scroll yang membawa pengunjung menembus ruang gambar.',
    pitch:
      'Dua belas variasi efek scroll 3D mendalam: koridor foto, terbang melewati galeri, tunnel, spiral, dan ruang-ruang putih yang berganti mengikuti guliran.',
    points: [
      '12 variasi pemandangan 3D dalam satu paket demo',
      'Koridor foto, flythrough galeri, tunnel, spiral, hills, dan turns',
      'Ditenagai three.js WebGPU, GSAP, Lenis, dan Observer',
    ],
    screenshot: '/landing/depth-scroll.webp',
    previewUrl: '/preview/depth-scroll',
  },
];

type ZoneTabKey = 'content' | 'look' | 'inbox' | 'care';

const WORKSPACE_ZONES: Array<{
  key: ZoneTabKey;
  label: string;
  caption: string;
  items: Array<{ icon: typeof FolderKanban; title: string; desc: string }>;
}> = [
  {
    key: 'content',
    label: 'Isi & Karya',
    caption: 'Semua isi utama portofolio — ketik, unggah foto, simpan, langsung tayang.',
    items: [
      {
        icon: FolderKanban,
        title: 'Daftar Karya & Cerita Proyek',
        desc: 'Tambah, ubah, dan urutkan karya. Setiap proyek bisa dilengkapi cerita masalah, solusi, dan hasilnya.',
      },
      {
        icon: User,
        title: 'Profil & Status Ketersediaan',
        desc: 'Ubah nama, peran, foto/video profil, motto, dan tanda apakah kamu sedang buka proyek baru.',
      },
      {
        icon: BriefcaseBusiness,
        title: 'Pengalaman & Keahlian',
        desc: 'Tampilkan riwayat kerja, organisasi, serta daftar keahlian lengkap dengan ikon dan tingkatannya.',
      },
      {
        icon: Tag,
        title: 'Arsip Galeri & Kategori',
        desc: 'Simpan koleksi foto/video tambahan, kelompokkan karya dengan label, atau buat halaman khusus acara.',
      },
    ],
  },
  {
    key: 'look',
    label: 'Wajah Website',
    caption: 'Sesuaikan suasana visual tanpa harus mengubah kode apa pun.',
    items: [
      {
        icon: Palette,
        title: 'Wallpaper & Nuansa Warna',
        desc: 'Ganti latar belakang foto atau video bergerak serta warna aksen sesuai karakter karyamu.',
      },
      {
        icon: LayoutGrid,
        title: 'Susunan Menu & Dock',
        desc: 'Atur urutan aplikasi di dock bawah dan catatan tempel pembuka (khusus template OS Desktop).',
      },
      {
        icon: Frame,
        title: 'Editor Visual Khusus',
        desc: 'Template Infinite Canvas dan Majalah LeafThrough punya editor tata letak sendiri yang tinggal geser.',
      },
      {
        icon: Sparkles,
        title: 'Animasi Pembuka',
        desc: 'Pilih atau matikan animasi sambutan sebelum halaman utama websitemu muncul.',
      },
    ],
  },
  {
    key: 'inbox',
    label: 'Kontak & Pesan',
    caption: 'Permudah calon klien atau HR menghubungi kamu dalam sekali klik.',
    items: [
      {
        icon: PhoneCall,
        title: 'Info Kontak & Tautan Sosial',
        desc: 'Atur alamat email, nomor WhatsApp, kota domisili, dan tautan media sosial di satu tempat.',
      },
      {
        icon: MessageSquare,
        title: 'Testimoni & Obrolan',
        desc: 'Tampilkan ulasan klien terdahulu dalam format obrolan yang hangat dan mudah dibaca.',
      },
      {
        icon: BookOpen,
        title: 'CV Siap Unduh',
        desc: 'Pengunjung bisa melihat ringkasan riwayatmu dan menyimpannya dengan rapi kapan saja.',
      },
      {
        icon: Layers,
        title: 'Masukan Pengunjung',
        desc: 'Lihat komentar atau pesan singkat yang ditinggalkan pengunjung langsung dari ruang kelola.',
      },
    ],
  },
  {
    key: 'care',
    label: 'Pantau & Aman',
    caption: 'Alat bantu praktis supaya websitemu selalu rapi dan terjaga.',
    items: [
      {
        icon: BarChart3,
        title: 'Statistik Kunjungan',
        desc: 'Pantau berapa orang yang mampir dan karya mana yang paling sering dibuka.',
      },
      {
        icon: DatabaseBackup,
        title: 'Cadangan Data 1 Klik',
        desc: 'Simpan salinan seluruh isi websitemu kapan saja sebelum melakukan perubahan besar.',
      },
      {
        icon: Monitor,
        title: 'Riwayat Perubahan',
        desc: 'Catatan rapi setiap kali ada teks atau proyek yang diubah dari ruang kelola.',
      },
      {
        icon: ShieldCheck,
        title: 'Akun & File Milikmu Sendiri',
        desc: 'Website dan seluruh datanya berada di akun pribadimu, bukan menumpang di server kami.',
      },
    ],
  },
];

export function FiturShowcaseClient() {
  const [selectedTpl, setSelectedTpl] = useState<string>(SHOWCASE_TEMPLATES[0].id);
  const [selectedZone, setSelectedZone] = useState<ZoneTabKey>('content');
  const reduced = useReducedMotion();

  const currentTpl =
    SHOWCASE_TEMPLATES.find((t) => t.id === selectedTpl) ?? SHOWCASE_TEMPLATES[0];
  const currentZone =
    WORKSPACE_ZONES.find((z) => z.key === selectedZone) ?? WORKSPACE_ZONES[0];

  return (
    <>
      <StorefrontScrollProgress />
      {/* Hero Editorial */}
      <header className="sf-hero">
        <Reveal immediate y={20}>
          <span className="sf-kicker">Fitur &amp; Pengalaman</span>
          <h1 className="sf-display">
            Portofolio yang bikin karyamu diingat — dan gampang diedit sendiri.
          </h1>
        </Reveal>
        <Reveal immediate delay={0.1} y={20}>
          <p className="sf-lead">
            Bukan halaman daftar link yang terasa sama seperti milik orang lain.
            Pengunjung bisa langsung menyentuh, menggeser, dan menjelajahi karyamu.
            Untuk mengganti teks atau foto, kamu tinggal masuk ke ruang kelola dari
            browser — tanpa koding dan tanpa tunggu teknisi.
          </p>
          <div className="lp-actions" style={{ marginTop: 18 }}>
            <Link href="/harga" className="lp-btn lp-btn-primary">
              Lihat harga <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/" className="lp-btn">
              Coba demo di beranda
            </Link>
          </div>
        </Reveal>
      </header>

      {/* 01: Interactive 4-Template Showcase */}
      <section className="sf-section">
        <Reveal className="sf-section-head">
          <div>
            <span className="sf-section-num">01 / PILIHAN GAYA</span>
            <h2 className="sf-h2">Empat karakter tampilan, bukan template pasaran</h2>
            <p className="sf-sub">
              Klik tiap gaya di bawah untuk melihat tampilannya, lalu coba langsung demo aslinya.
            </p>
          </div>

          <LayoutGroup id="fitur-tpl-tabs">
            <div className="sf-tabs" role="tablist" aria-label="Pilih gaya template">
              {SHOWCASE_TEMPLATES.map((tpl) => {
                const active = tpl.id === selectedTpl;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedTpl(tpl.id)}
                    className={`sf-tab ${active ? 'sf-tab-active' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="fitur-tpl-pill"
                        className="sf-tab-pill"
                        aria-hidden="true"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                        }
                      />
                    )}
                    <span className="sf-tab-label">{tpl.name}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </Reveal>

        <Reveal delay={0.08}>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentTpl.id}
            role="tabpanel"
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: SF_EASE }}
            className="sf-stage-grid"
          >
            <div className="sf-stage-frame">
              <img
                src={currentTpl.screenshot}
                alt={`Tampilan template ${currentTpl.name}`}
              />
            </div>

            <div className="sf-stage-meta">
              <div>
                <span className="sf-tag">{currentTpl.tag}</span>
                <h3
                  style={{
                    margin: '12px 0 8px',
                    fontSize: 21,
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    lineHeight: 1.2,
                  }}
                >
                  {currentTpl.headline}
                </h3>
                <p className="lp-p" style={{ marginBottom: 0 }}>
                  {currentTpl.pitch}
                </p>

                <ul className="sf-checklist">
                  {currentTpl.points.map((point) => (
                    <li key={point}>
                      <Check size={16} className="sf-check-icon" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lp-actions" style={{ marginTop: 8 }}>
                <Link
                  href={`/checkout?template=${currentTpl.id}`}
                  className="lp-btn lp-btn-primary"
                >
                  Pesan {currentTpl.name} <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
                <a
                  href={currentTpl.previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lp-btn"
                >
                  Buka demo live <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
        </Reveal>
      </section>

      {/* 02: Interactive Workspace Tour */}
      <section className="sf-section">
        <Reveal className="sf-section-head">
          <div>
            <span className="sf-section-num">02 / RUANG KELOLA MANDIRI</span>
            <h2 className="sf-h2">Semua isi website bisa kamu ubah sendiri</h2>
            <p className="sf-sub">{currentZone.caption}</p>
          </div>

          <LayoutGroup id="fitur-zone-tabs">
            <div className="sf-tabs" role="tablist" aria-label="Kategori fitur ruang kelola">
              {WORKSPACE_ZONES.map((zone) => {
                const active = zone.key === selectedZone;
                return (
                  <button
                    key={zone.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedZone(zone.key)}
                    className={`sf-tab ${active ? 'sf-tab-active' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="fitur-zone-pill"
                        className="sf-tab-pill"
                        aria-hidden="true"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                        }
                      />
                    )}
                    <span className="sf-tab-label">{zone.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </Reveal>

        <Reveal delay={0.06}>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentZone.key}
              role="tabpanel"
              initial={reduced ? false : 'hidden'}
              animate="visible"
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              variants={{
                hidden: {},
                visible: {
                  transition: { staggerChildren: reduced ? 0 : 0.055 },
                },
              }}
              className="sf-feature-grid"
            >
              {currentZone.items.map((item) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    variants={{
                      hidden: reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 18, scale: 0.985 },
                      visible: {
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        transition: { duration: reduced ? 0 : 0.42, ease: SF_EASE },
                      },
                    }}
                    className="sf-feature-cell"
                  >
                    <div className="sf-feature-head">
                      <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                      <h3 className="sf-feature-title">{item.title}</h3>
                    </div>
                    <p className="sf-feature-desc">{item.desc}</p>
                  </motion.div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </Reveal>
      </section>

      {/* 03: Foto/Video Ringan & Batas Jujur */}
      <section className="sf-section">
        <Reveal>
          <span className="sf-section-num">03 / MEDIA &amp; TRANSPARANSI</span>
        </Reveal>
        <RevealGroup className="sf-split" style={{ marginTop: 12 }} stagger={0.12}>
          <RevealItem className="sf-panel">
            <div className="sf-feature-head" style={{ marginBottom: 10 }}>
              <ImageIcon size={18} strokeWidth={1.9} aria-hidden="true" />
              <h2 className="lp-h2" style={{ margin: 0 }}>
                Foto &amp; video otomatis ringan
              </h2>
            </div>
            <p className="lp-p">
              Kamu tidak perlu repot mengecilkan ukuran file di aplikasi lain sebelum mengunggah karya.
            </p>
            <ul className="sf-checklist">
              <li>
                <Check size={16} className="sf-check-icon" aria-hidden="true" />
                <span>Video besar diperkecil otomatis di browser supaya hemat kuota dan cepat dibuka.</span>
              </li>
              <li>
                <Check size={16} className="sf-check-icon" aria-hidden="true" />
                <span>Gambar sampul video dibuat otomatis — tidak perlu membuat thumbnail manual.</span>
              </li>
              <li>
                <Check size={16} className="sf-check-icon" aria-hidden="true" />
                <span>Seluruh foto &amp; video tersimpan di akun milikmu sendiri, bukan menumpang di server kami.</span>
              </li>
              <li>
                <Check size={16} className="sf-check-icon" aria-hidden="true" />
                <span>Hapus atau ganti file cukup langsung dari ruang kelola websitemu.</span>
              </li>
            </ul>
          </RevealItem>

          <RevealItem className="sf-panel sf-panel-dark">
            <span
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 11,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: 'rgba(244, 241, 236, 0.55)',
              }}
            >
              Biar jelas dari awal
            </span>
            <h2 className="lp-h2" style={{ marginTop: 8, color: '#ffffff' }}>
              Yang tidak termasuk di paket standar
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.65, marginBottom: 14 }}>
              Kami lebih suka jujur di depan supaya tidak ada biaya atau aturan yang bikin kaget belakangan:
            </p>
            <ul className="lp-list" style={{ marginBottom: 0 }}>
              <li>
                Mengubah struktur tata letak besar-besaran atau menambah halaman baru di luar bawaan template dihitung sebagai pekerjaan tambahan.
              </li>
              <li>
                Sambungan ke sistem pihak ketiga khusus (misalnya toko online dengan ongkir atau pembayaran otomatis) dibicarakan terpisah.
              </li>
              <li>
                Fitur unggah foto &amp; video memakai penyimpanan gratis 10 GB yang meminta verifikasi kartu/PayPal di akun pribadimu. Kalau belum siap, websitemu tetap bisa online lebih dulu.
              </li>
            </ul>
          </RevealItem>
        </RevealGroup>
      </section>

      {/* Bottom CTA */}
      <Reveal className="sf-cta-bar">
        <div>
          <h2 className="sf-h2" style={{ color: '#ffffff' }}>
            Sudah ketemu gaya yang cocok buat karyamu?
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'rgba(244, 241, 236, 0.78)' }}>
            Cek harga sekali bayar dan simulasi potongan kalau mau ambil lebih dari satu gaya.
          </p>
        </div>
        <div className="lp-actions" style={{ marginTop: 0 }}>
          <Link href="/harga" className="sf-btn-light">
            Lihat harga &amp; paket <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/cara-pesan" className="sf-btn-outline-light">
            Cara pesan
          </Link>
        </div>
      </Reveal>
    </>
  );
}
