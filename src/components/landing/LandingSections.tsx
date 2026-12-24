'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Cloud,
  Cpu,
  Database,
  Download,
  Film,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Lock,
  ShieldCheck,
  Sliders,
  Upload,
  Wallet,
  X as XIcon,
} from 'lucide-react';
import { CheckMark, SF_EASE } from '@/components/storefront/StorefrontMotion';
import { BASE_PRICE } from '@/constants/pricing';
import { DEFAULT_SUPPORT_EMAIL } from '@/lib/constants';
import { DEFAULT_BUNDLE_TIERS, type BundleTier } from '@/lib/services/checkoutPricing';
import { useHomepageGsap } from './useHomepageGsap';
import './landing-sections.css';

interface LandingSectionsProps {
  basePrice?: number;
  bundleTiers?: BundleTier[];
  /** true = dirender di dalam panel sheet single-page (tanpa animasi scroll window). */
  panelMode?: boolean;
  /** Panel aktif single-page: hanya section dengan `data-panel` ini yang tampil. */
  activePanel?: 'jaminan' | 'performa' | 'workspace' | 'faq' | null;
}

type PipelineStepId = 'upload' | 'compress' | 'isolate' | 'edge';

interface PipelineStep {
  id: PipelineStepId;
  num: string;
  shortLabel: string;
  title: string;
  badge: string;
  concreteLine: string;
  detail: string;
  bullets: string[];
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    id: 'upload',
    num: '01',
    shortLabel: 'Unggah Browser',
    title: 'Tarik file langsung dari browser — tanpa FTP atau cPanel',
    badge: 'WORKSPACE MANDIRI',
    concreteLine: 'Ganti foto atau tambah proyek semudah unggah ke media sosial.',
    detail:
      'Semua konten proyek, bio, dan media dikelola dari Workspace di browser. Tidak perlu buka kode, tidak perlu sewa jasa maintenance tiap mau ganti 1 gambar.',
    bullets: [
      'Validasi format & batas ukuran otomatis sebelum file dikirim',
      'Preview instan di Workspace sebelum dipublikasikan ke pengunjung',
      'Bisa diakses dari laptop maupun HP kapan saja',
    ],
  },
  {
    id: 'compress',
    num: '02',
    shortLabel: 'Kompresi + Poster',
    title: 'Video diringankan & dibuatkan poster otomatis sebelum tayang',
    badge: 'FFMPEG DI BROWSER',
    concreteLine: 'Klien langsung melihat visual tajam di detik pertama, bukan layar hitam loading.',
    detail:
      'Setiap video yang kamu unggah diproses otomatis menjadi versi ringan + frame poster. Saat pengunjung membuka situsmu di jaringan seluler, gambar langsung muncul duluan sementara video memutar mulus.',
    bullets: [
      'Kompresi video berjalan di browser tanpa membebani server',
      'Poster otomatis mencegah layar blank saat koneksi pengunjung lambat',
      'Hemat ruang penyimpanan sehingga kuota 10 GB jauh lebih awet',
    ],
  },
  {
    id: 'isolate',
    num: '03',
    shortLabel: 'Cloudflare Pribadi',
    title: '1 klien = 1 akun Cloudflare sendiri + 10 GB ruang media gratis',
    badge: 'CLOUDFLARE D1 + R2',
    concreteLine: 'Muat ribuan foto tajam & puluhan video karya — tanpa sewa hosting bulanan.',
    detail:
      'Situsmu tidak ditumpuk bareng ratusan pengguna lain di server patungan. Kamu mendapat database D1 dan penyimpanan media R2 10 GB gratis di akun Cloudflare milikmu sendiri, lengkap dengan meteran kuota di Workspace.',
    bullets: [
      'Data proyek (D1) & media (R2) terisolasi khusus untuk situsmu',
      'Kuota gratis 10 GB R2 + indikator peringatan otomatis di Workspace',
      'Ekspor cadangan database 1 klik kapan saja — data tetap milikmu',
    ],
  },
  {
    id: 'edge',
    num: '04',
    shortLabel: 'Edge & Proteksi',
    title: 'Ditayangkan dari jaringan global Cloudflare dengan proteksi aktif',
    badge: 'GLOBAL EDGE + SHIELD',
    concreteLine: 'Tetap kencang dibuka di Jakarta, Singapura, sampai Eropa — sekaligus aman dari bot.',
    detail:
      'Situs berjalan di atas Cloudflare Workers & jaringan edge global. Sertifikat SSL HTTPS aktif otomatis, file media disajikan cepat lewat cache, dan lapisan proteksi Cloudflare menjaga situs dari spam maupun serangan DDoS.',
    bullets: [
      'SSL HTTPS otomatis aktif sejak hari pertama tayang',
      'Proteksi DDoS & filter trafik bot bawaan jaringan Cloudflare',
      'Siap disambungkan ke domain pribadi (.com / .id) kapan saja',
    ],
  },
];

type WorkspaceTabId = 'projects' | 'editor' | 'backup';

const FAQ_ITEMS = [
  {
    q: 'Apakah benar tidak ada biaya bulanan setelah bayar sekali?',
    a: 'Benar. Pembayaran ke Make it Better Studio hanya satu kali di awal. Hosting, database D1, dan ruang media R2 hingga 10 GB memanfaatkan paket gratis Cloudflare di akun pribadimu. Biaya terpisah hanya ada jika nanti kamu memilih membeli domain pribadi (.com/.id) dari penyedia domain pilihanmu.',
  },
  {
    q: 'Apakah wajib punya kartu kredit untuk mulai online?',
    a: 'Tidak untuk mulai online. Kami bantu siapkan akun, database, dan deploy situsmu hingga tayang dalam 1×24 jam. Verifikasi kartu debit berlogo Visa/Mastercard atau PayPal hanya diminta Cloudflare ketika kamu ingin mengaktifkan bucket media R2 10 GB gratis langsung di akunmu sendiri.',
  },
  {
    q: 'Saya tidak paham coding atau server, apakah tetap bisa kelola sendiri?',
    a: 'Bisa. Seluruh setup teknis sampai website online kami kerjakan sampai beres. Setelah itu kamu cukup login ke Workspace lewat browser untuk tambah proyek, ganti teks bio, ubah wallpaper, atau mengunduh cadangan data dengan klik biasa.',
  },
  {
    q: 'Bagaimana kalau nanti saya ingin pakai domain sendiri seperti namaku.com?',
    a: 'Bisa kapan saja. Kamu bisa mulai dari alamat gratis bawaan terlebih dahulu, lalu menyambungkan domain pribadi (.com, .id, .my.id, dan lainnya) kapan pun siap mengikuti panduan singkat di Workspace.',
  },
] as const;

function formatIdr(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export default function LandingSections({
  basePrice = BASE_PRICE,
  bundleTiers = DEFAULT_BUNDLE_TIERS,
  panelMode = false,
  activePanel = null,
}: LandingSectionsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [activePipe, setActivePipe] = useState<PipelineStepId>('isolate');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTabId>('projects');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useHomepageGsap({ rootRef, enabled: !panelMode });

  const activePipelineStep =
    PIPELINE_STEPS.find((step) => step.id === activePipe) ?? PIPELINE_STEPS[0];
  const activePipeIndex = PIPELINE_STEPS.findIndex((step) => step.id === activePipe);

  const maxDiscount = bundleTiers.reduce((max, tier) => Math.max(max, tier.percent), 0);
  const priceText = formatIdr(basePrice);
  const year = new Date().getFullYear();

  return (
    <div
      ref={rootRef}
      className={`hm-sections${panelMode ? ' is-panel' : ''}`}
      data-active-panel={activePanel ?? undefined}
    >
      {/* ================================================================
          SECTION 01 — 4 KARTU JAMINAN INSTAN
         ================================================================ */}
      <section className="hm-band hm-band-white" data-panel="jaminan" aria-labelledby="hm-guarantees-heading">
        <div className="hm-gsap-rule" data-gsap="rule" aria-hidden="true" />
        <div className="hm-container">
          <div className="hm-section-head">
            <div>
              <span className="hm-kicker">01 · KENAPA BAYAR SEKALI LEBIH MASUK AKAL</span>
              <h2 id="hm-guarantees-heading" className="hm-h2" data-gsap="mask-heading">
                Spesifikasi yang langsung kebayang manfaatnya.
              </h2>
            </div>
            <p className="hm-head-sub" data-gsap="subcopy">
              Tanpa istilah teknis yang bikin bingung dan tanpa langganan bulanan yang diam-diam
              menguras saldo.
              {maxDiscount > 0 && (
                <>
                  {' '}
                  Ambil lebih dari satu template? Diskon bundel otomatis hingga{' '}
                  <strong>{maxDiscount}%</strong>.
                </>
              )}
            </p>
          </div>

          <div className="hm-guarantee-grid" data-gsap="swiss-grid">
            <div className="hm-guarantee-cell" data-gsap="swiss-item">
              <div className="hm-guarantee-top">
                <Wallet size={20} strokeWidth={1.75} className="hm-icon-cobalt" aria-hidden="true" />
              </div>
              <h3 className="hm-guarantee-title">Sekali bayar {priceText}</h3>
              <p className="hm-guarantee-body">
                <strong>Tanpa tagihan bulanan dari kami.</strong> Bandingkan dengan website builder
                yang menagih ratusan ribu tiap bulan hanya supaya situsmu tidak diturunkan.
              </p>
            </div>

            <div className="hm-guarantee-cell" data-gsap="swiss-item">
              <div className="hm-guarantee-top">
                <HardDrive
                  size={20}
                  strokeWidth={1.75}
                  className="hm-icon-cobalt"
                  aria-hidden="true"
                />
                <span className="hm-micro-tag hm-micro-tag-lime">10 GB GRATIS</span>
              </div>
              <h3 className="hm-guarantee-title">Gratis 10 GB ruang media</h3>
              <p className="hm-guarantee-body">
                <strong>Muat ribuan foto tajam &amp; puluhan video karya</strong> di Cloudflare R2
                pribadimu — lengkap dengan meteran kapasitas otomatis di Workspace.
              </p>
            </div>

            <div className="hm-guarantee-cell" data-gsap="swiss-item">
              <div className="hm-guarantee-top">
                <ShieldCheck
                  size={20}
                  strokeWidth={1.75}
                  className="hm-icon-cobalt"
                  aria-hidden="true"
                />
              </div>
              <h3 className="hm-guarantee-title">Dilindungi jaringan global</h3>
              <p className="hm-guarantee-body">
                <strong>Cepat dibuka di HP klien dari mana saja.</strong> Sudah termasuk SSL HTTPS
                otomatis, cache edge global, serta proteksi DDoS &amp; spam bot.
              </p>
            </div>

            <div className="hm-guarantee-cell" data-gsap="swiss-item">
              <div className="hm-guarantee-top">
                <Clock size={20} strokeWidth={1.75} className="hm-icon-cobalt" aria-hidden="true" />
              </div>
              <h3 className="hm-guarantee-title">Aktif 1×24 jam tanpa ribet</h3>
              <p className="hm-guarantee-body">
                <strong>Tanpa wajib kartu kredit untuk mulai online.</strong> Setup sampai tayang
                kami kerjakan, plus garansi 7 hari uang kembali bila situs tidak sesuai pesanan
                atau terkendala teknis yang tak terselesaikan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 02 — DI BALIK KECEPATAN & KEAMANAN (Solid Dark #0D0D10)
         ================================================================ */}
      <section
        id="performa"
        data-panel="performa"
        className="hm-band hm-band-dark"
        aria-labelledby="hm-performance-heading"
      >
        <div className="hm-container">
          <div className="hm-section-head hm-section-head-dark">
            <div>
              <span className="hm-kicker hm-kicker-lime">
                02 · DI BALIK KECEPATAN &amp; KEAMANAN
              </span>
              <h2 id="hm-performance-heading" className="hm-h2 hm-h2-dark" data-gsap="mask-heading">
                Cepat dibuka di HP klien. Terisolasi di akun Cloudflare pribadimu.
              </h2>
            </div>
            <p className="hm-head-sub hm-head-sub-dark" data-gsap="subcopy">
              Klik tiap tahap alur di bawah untuk melihat bagaimana karya yang kamu unggah
              diproses, disimpan, dan dikirim ke layar pengunjung tanpa melambat.
            </p>
          </div>

          <div
            className="hm-pipe-track"
            data-gsap="swiss-grid"
            role="tablist"
            aria-label="Tahapan arsitektur kecepatan dan keamanan Cloudflare"
          >
            {PIPELINE_STEPS.map((step, idx) => {
              const isActive = step.id === activePipe;
              const isPassed = idx <= activePipeIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActivePipe(step.id)}
                  data-gsap="swiss-item"
                  className={`hm-pipe-node${isActive ? ' is-active' : ''}${isPassed ? ' is-passed' : ''}`}
                >
                  <span className="hm-pipe-num">{step.num}</span>
                  <span className="hm-pipe-name">{step.shortLabel}</span>
                  <span className="hm-pipe-bar" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div
            className="hm-pipe-inspector"
            data-gsap="curtain"
            role="tabpanel"
            aria-label={activePipelineStep.title}
          >
            <div className="hm-pipe-visual" data-gsap="parallax">
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={activePipelineStep.id}
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: reduced ? 0 : 0.22, ease: SF_EASE }}
                  className="hm-schematic-wrap"
                >
                  <PipelineSchematic stepId={activePipelineStep.id} reduced={Boolean(reduced)} />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="hm-pipe-copy">
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={activePipelineStep.id}
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: reduced ? 0 : 0.2, ease: SF_EASE }}
                >
                  <span className="hm-pipe-badge">{activePipelineStep.badge}</span>
                  <h3 className="hm-pipe-title">{activePipelineStep.title}</h3>
                  <p className="hm-pipe-concrete">{activePipelineStep.concreteLine}</p>
                  <p className="hm-pipe-detail">{activePipelineStep.detail}</p>
                  <ul className="hm-pipe-bullets">
                    {activePipelineStep.bullets.map((item) => (
                      <li key={item}>
                        <span className="hm-pipe-check" aria-hidden="true">
                          <CheckMark />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 03 — WORKSPACE MANDIRI + PERBANDINGAN JUJUR
         ================================================================ */}
      <section className="hm-band hm-band-white" data-panel="workspace" aria-labelledby="hm-workspace-heading">
        <div className="hm-gsap-rule" data-gsap="rule" aria-hidden="true" />
        <div className="hm-container">
          <div className="hm-section-head">
            <div>
              <span className="hm-kicker">03 · KELOLA SENDIRI TANPA CODING</span>
              <h2 id="hm-workspace-heading" className="hm-h2" data-gsap="mask-heading">
                Ganti proyek, tampilan, dan cadangan data dalam hitungan klik.
              </h2>
            </div>
            <p className="hm-head-sub" data-gsap="subcopy">
              Setelah situs online, kamu mendapat akses Workspace pribadi lewat browser — tidak
              bergantung ke developer setiap kali ingin memperbarui karya.
            </p>
          </div>

          <div className="hm-ws-frame" data-gsap="curtain">
            <div className="hm-ws-topbar">
              <div className="hm-ws-window-controls" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <span className="hm-ws-address">namamu.workers.dev/admin · Workspace Klien</span>
              <span className="hm-ws-sample-tag">Contoh tampilan</span>
            </div>

            <div className="hm-ws-body">
              <div
                className="hm-ws-sidebar"
                role="tablist"
                aria-label="Fitur utama Workspace klien"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={workspaceTab === 'projects'}
                  onClick={() => setWorkspaceTab('projects')}
                  className={`hm-ws-nav-btn${workspaceTab === 'projects' ? ' is-active' : ''}`}
                >
                  <Layers size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Kelola Karya &amp; Kuota</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={workspaceTab === 'editor'}
                  onClick={() => setWorkspaceTab('editor')}
                  className={`hm-ws-nav-btn${workspaceTab === 'editor' ? ' is-active' : ''}`}
                >
                  <Sliders size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Editor Tata Letak</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={workspaceTab === 'backup'}
                  onClick={() => setWorkspaceTab('backup')}
                  className={`hm-ws-nav-btn${workspaceTab === 'backup' ? ' is-active' : ''}`}
                >
                  <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Cadangan 1 Klik</span>
                </button>
              </div>

              <div className="hm-ws-canvas" role="tabpanel">
                <AnimatePresence initial={false} mode="wait">
                  <motion.div
                    key={workspaceTab}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: reduced ? 0 : 0.2, ease: SF_EASE }}
                  >
                    <WorkspacePreviewPanel tab={workspaceTab} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="hm-compare-head">
            <span className="hm-kicker">PERBANDINGAN JUJUR</span>
            <h3 className="hm-h3-lg" data-gsap="mask-heading">
              Kenapa tidak sewa website builder bulanan saja?
            </h3>
          </div>

          <div className="hm-compare-grid" data-gsap="swiss-grid">
            <div className="hm-compare-col hm-compare-col-muted" data-gsap="swiss-item">
              <div className="hm-compare-label">WEBSITE BUILDER LANGGANAN</div>
              <h4 className="hm-compare-title">Bayar terus tiap bulan selama situs ingin hidup</h4>
              <ul className="hm-compare-list">
                <li>
                  <XIcon size={15} strokeWidth={1.75} className="hm-icon-muted" aria-hidden="true" />
                  <span>Biaya rutin Rp150rb–Rp400rb/bulan (±Rp1,8jt–Rp4,8jt tiap tahun)</span>
                </li>
                <li>
                  <XIcon size={15} strokeWidth={1.75} className="hm-icon-muted" aria-hidden="true" />
                  <span>Berhenti berlangganan berarti situs bisa diturunkan atau terkunci</span>
                </li>
                <li>
                  <XIcon size={15} strokeWidth={1.75} className="hm-icon-muted" aria-hidden="true" />
                  <span>Tata letak grid standar yang mudah tertukar dengan portofolio lain</span>
                </li>
                <li>
                  <XIcon size={15} strokeWidth={1.75} className="hm-icon-muted" aria-hidden="true" />
                  <span>Data terkunci di platform tertutup, sulit diekspor utuh</span>
                </li>
              </ul>
            </div>

            <div className="hm-compare-col hm-compare-col-featured" data-gsap="swiss-item">
              <div className="hm-compare-label-row">
                <span className="hm-compare-label hm-compare-label-lime">
                  MAKE IT BETTER STUDIO
                </span>
                <span className="hm-chip-lime">BAYAR SEKALI</span>
              </div>
              <h4 className="hm-compare-title hm-compare-title-dark">
                {priceText} sekali bayar — akun &amp; situs jadi milikmu
              </h4>
              <ul className="hm-compare-list hm-compare-list-dark">
                <li>
                  <span className="hm-check-box hm-check-box-lime" aria-hidden="true">
                    <CheckMark />
                  </span>
                  <span>
                    <strong>Tanpa biaya bulanan</strong> dari kami — hemat jutaan rupiah dalam
                    jangka panjang
                  </span>
                </li>
                <li>
                  <span className="hm-check-box hm-check-box-lime" aria-hidden="true">
                    <CheckMark />
                  </span>
                  <span>
                    <strong>Akun Cloudflare pribadi</strong> (D1 + 10 GB R2 gratis + SSL &amp;
                    proteksi global)
                  </span>
                </li>
                <li>
                  <span className="hm-check-box hm-check-box-lime" aria-hidden="true">
                    <CheckMark />
                  </span>
                  <span>
                    <strong>Gaya interaktif khas</strong> — coba langsung lewat tumpukan Live Web di
                    atas
                  </span>
                </li>
                <li>
                  <span className="hm-check-box hm-check-box-lime" aria-hidden="true">
                    <CheckMark />
                  </span>
                  <span>
                    <strong>Aktif 1×24 jam</strong> + cadangan data 1 klik + garansi 7 hari uang
                    kembali
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 04 — MINI FAQ AKORDEON + CTA PENUTUP + FOOTER
         ================================================================ */}
      <section className="hm-band hm-band-paper" data-panel="faq" aria-labelledby="hm-faq-heading">
        <div className="hm-gsap-rule" data-gsap="rule" aria-hidden="true" />
        <div className="hm-container">
          <div className="hm-faq-layout">
            <div>
              <span className="hm-kicker">04 · PERTANYAAN YANG PALING SERING MUNCUL</span>
              <h2 id="hm-faq-heading" className="hm-h2" data-gsap="mask-heading">
                Biar tidak ada keraguan sebelum pesan.
              </h2>
              <p className="hm-head-sub" data-gsap="subcopy">
                Masih ingin lihat rincian paket, cara kerja, atau panduan lengkap? Semua halaman
                transparan dan terbuka sebelum kamu memutuskan.
              </p>
              <div className="hm-faq-links">
                <Link href="/cara-pesan" className="hm-inline-link">
                  <span>Lihat alur pemesanan 1×24 jam</span>
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link href="/fitur" className="hm-inline-link">
                  <span>Baca rincian fitur lengkap</span>
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="hm-faq-list" data-gsap="swiss-grid">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    data-gsap="swiss-item"
                    className={`hm-faq-item${isOpen ? ' is-open' : ''}`}
                  >
                    <button
                      type="button"
                      className="hm-faq-trigger"
                      aria-expanded={isOpen}
                      aria-controls={`hm-faq-panel-${idx}`}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        size={18}
                        strokeWidth={1.75}
                        className={`hm-faq-chevron${isOpen ? ' is-open' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={`hm-faq-panel-${idx}`}
                          initial={reduced ? false : { height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                          transition={{ duration: reduced ? 0 : 0.22, ease: SF_EASE }}
                          className="hm-faq-panel"
                        >
                          <p>{item.a}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hm-cta-box" data-gsap="curtain">
            <div className="hm-cta-copy">
              <span className="hm-chip-lime">SIAP ONLINE 1×24 JAM · GARANSI 7 HARI</span>
              <h2 className="hm-cta-title">
                Punya portofolio yang langsung bikin klien ingat — cukup bayar sekali.
              </h2>
              <p className="hm-cta-sub">
                Mulai dari {priceText} untuk 1 gaya pilihanmu. Tanpa langganan bulanan, gratis 10
                GB ruang media Cloudflare R2, dan dikelola sendiri dari browser.
              </p>
            </div>
            <div className="hm-cta-actions">
              <Link href="/checkout" className="hm-btn hm-btn-lime">
                Pesan Sekarang
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link href="/harga" className="hm-btn hm-btn-dark-outline">
                Hitung Paket &amp; Diskon
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Storefront Footer */}
      <footer className="hm-footer" data-panel="faq">
        <div className="hm-container hm-footer-inner">
          <div className="hm-footer-brand">
            <span className="hm-footer-copy">© {year} Make it Better Studio</span>
            <a className="hm-footer-email" href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}>
              {DEFAULT_SUPPORT_EMAIL}
            </a>
          </div>

          <nav className="hm-footer-nav" aria-label="Tautan footer storefront">
            <div className="hm-footer-group">
              <span className="hm-footer-group-title">Produk</span>
              <div className="hm-footer-links">
                <Link href="/fitur">Fitur</Link>
                <Link href="/harga">Harga</Link>
                <Link href="/cara-pesan">Cara Pesan</Link>
                <Link href="/panduan">Panduan Klien</Link>
              </div>
            </div>
            <div className="hm-footer-group">
              <span className="hm-footer-group-title">Legal</span>
              <div className="hm-footer-links">
                <Link href="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
                <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>
              </div>
            </div>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/* ==========================================================================
   Visual Schematic Components — Section 02 (Framer Performance Inspired)
   ========================================================================== */

function PipelineSchematic({ stepId, reduced }: { stepId: PipelineStepId; reduced: boolean }) {
  if (stepId === 'upload') {
    return (
      <div className="hm-sch-card">
        <div className="hm-sch-head">
          <span className="hm-sch-label">WORKSPACE UPLOADER</span>
          <span className="hm-sch-pill">BROWSER LANGSUNG</span>
        </div>
        <div className="hm-sch-dropzone">
          <Upload size={22} strokeWidth={1.75} className="hm-sch-icon-lime" aria-hidden="true" />
          <p className="hm-sch-drop-title">Tarik foto atau video karyamu ke sini</p>
          <p className="hm-sch-drop-sub">JPG, PNG, WebP, MP4 · Validasi ukuran otomatis</p>
        </div>
        <div className="hm-sch-file-list">
          <div className="hm-sch-file-row">
            <ImageIcon size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>brand-identity-cover.webp</span>
            <span className="hm-sch-file-ok">Siap tayang</span>
          </div>
          <div className="hm-sch-file-row">
            <Film size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>showreel-motion-2026.mp4</span>
            <span className="hm-sch-file-accent">Kompresi otomatis</span>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === 'compress') {
    return (
      <div className="hm-sch-card">
        <div className="hm-sch-head">
          <span className="hm-sch-label">MEDIA PIPELINE OTOMATIS</span>
          <span className="hm-sch-pill">TANPA LAYAR HITAM</span>
        </div>
        <div className="hm-sch-flow">
          <div className="hm-sch-box">
            <Film size={16} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <strong>Video Mentah</strong>
              <span>File besar dari kamera / render</span>
            </div>
          </div>
          <motion.div
            className="hm-sch-arrow"
            aria-hidden="true"
            animate={reduced ? undefined : { y: [0, 3, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Cpu size={15} strokeWidth={1.75} />
            <span>FFmpeg di Browser</span>
          </motion.div>
          <div className="hm-sch-outputs">
            <div className="hm-sch-out-chip">
              <strong>Video Utama Ringan</strong>
              <span>Putar mulus di mobile</span>
            </div>
            <div className="hm-sch-out-chip">
              <strong>Poster Frame Otomatis</strong>
              <span>Langsung tampil di detik ke-1</span>
            </div>
            <div className="hm-sch-out-chip">
              <strong>Klip Preview Cepat</strong>
              <span>Hemat kuota pengunjung</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === 'isolate') {
    return (
      <div className="hm-sch-card">
        <div className="hm-sch-head">
          <span className="hm-sch-label">AKUN CLOUDFLARE PRIBADIMU</span>
          <span className="hm-sch-pill hm-sch-pill-lime">1 KLIEN = 1 AKUN</span>
        </div>
        <div className="hm-sch-quota-box">
          <div className="hm-sch-quota-top">
            <span className="hm-sch-quota-name">
              <HardDrive size={14} strokeWidth={1.75} aria-hidden="true" />
              Cloudflare R2 · Gratis 10 GB
            </span>
            <span className="hm-sch-quota-val">1,8 GB / 10 GB</span>
          </div>
          <div className="hm-sch-meter" aria-hidden="true">
            <div className="hm-sch-meter-fill" data-gsap="meter-fill" style={{ width: '18%' }} />
          </div>
          <p className="hm-sch-quota-note">
            Ilustrasi: 250 foto tajam + 12 video karya baru memakai ~18% kuota. Workspace memberi
            peringatan merah jika mendekati 10 GB.
          </p>
        </div>
        <div className="hm-sch-pair">
          <div className="hm-sch-mini">
            <Database size={15} strokeWidth={1.75} className="hm-sch-icon-lime" aria-hidden="true" />
            <strong>Database D1 Sendiri</strong>
            <span>Proyek &amp; profil tidak campur klien lain</span>
          </div>
          <div className="hm-sch-mini">
            <Lock size={15} strokeWidth={1.75} className="hm-sch-icon-lime" aria-hidden="true" />
            <strong>Kontrol Penuh</strong>
            <span>Ekspor cadangan data kapan saja</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="hm-sch-card">
      <div className="hm-sch-head">
        <span className="hm-sch-label">CLOUDFLARE GLOBAL EDGE</span>
        <span className="hm-sch-pill hm-sch-pill-lime">HTTPS + PROTEKSI AKTIF</span>
      </div>
      <div className="hm-sch-edge-diagram">
        <div className="hm-sch-edge-col">
          <span className="hm-sch-edge-tag">Pengunjung</span>
          <div className="hm-sch-edge-pill">
            <Globe size={13} strokeWidth={1.75} aria-hidden="true" /> Jakarta
          </div>
          <div className="hm-sch-edge-pill">
            <Globe size={13} strokeWidth={1.75} aria-hidden="true" /> Singapura
          </div>
          <div className="hm-sch-edge-pill">
            <Globe size={13} strokeWidth={1.75} aria-hidden="true" /> Global
          </div>
        </div>

        <div className="hm-sch-edge-shield">
          <ShieldCheck
            size={24}
            strokeWidth={1.75}
            className="hm-sch-icon-lime"
            aria-hidden="true"
          />
          <strong>Cloudflare Edge</strong>
          <ul className="hm-sch-edge-points">
            <li>SSL HTTPS Otomatis</li>
            <li>DDoS &amp; Bot Shield</li>
            <li>Global Edge Cache</li>
          </ul>
        </div>

        <div className="hm-sch-edge-col">
          <span className="hm-sch-edge-tag">Akunmu</span>
          <div className="hm-sch-edge-pill hm-sch-edge-pill-accent">
            <Cloud size={13} strokeWidth={1.75} aria-hidden="true" /> Worker
          </div>
          <div className="hm-sch-edge-pill hm-sch-edge-pill-accent">
            <Database size={13} strokeWidth={1.75} aria-hidden="true" /> D1 + R2
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   Interactive Workspace Miniature Panel — Section 03
   ========================================================================== */

function WorkspacePreviewPanel({ tab }: { tab: WorkspaceTabId }) {
  if (tab === 'projects') {
    return (
      <div className="hm-ws-panel">
        <div className="hm-ws-panel-head">
          <div>
            <h4>Daftar Proyek &amp; Pemakaian Kuota R2</h4>
            <p>Tambah, edit urutan, atau sembunyikan proyek langsung dari browser.</p>
          </div>
          <span className="hm-ws-cap-tag">CRUD Proyek</span>
        </div>

        <div className="hm-ws-quota-strip">
          <div className="hm-ws-quota-text">
            <span>Kuota Media R2 (Gratis)</span>
            <strong>1,4 GB / 10 GB · Aman</strong>
          </div>
          <div className="hm-ws-quota-track" aria-hidden="true">
            <span data-gsap="meter-fill" style={{ width: '14%' }} />
          </div>
        </div>

        <div className="hm-ws-rows">
          <div className="hm-ws-row">
            <div>
              <strong>Rebrand Identitas Kopi Lokal</strong>
              <span>Branding · 8 foto + 1 video</span>
            </div>
            <span className="hm-ws-badge-live">Tayang</span>
          </div>
          <div className="hm-ws-row">
            <div>
              <strong>Desain Aplikasi Fintech Mobile</strong>
              <span>UI/UX · 12 layar interaktif</span>
            </div>
            <span className="hm-ws-badge-live">Tayang</span>
          </div>
          <div className="hm-ws-row">
            <div>
              <strong>Konsep Eksibisi 2026</strong>
              <span>Arsip · Disimpan sebagai draf</span>
            </div>
            <span className="hm-ws-badge-draft">Draf</span>
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'editor') {
    return (
      <div className="hm-ws-panel">
        <div className="hm-ws-panel-head">
          <div>
            <h4>Editor Tampilan, Wallpaper &amp; Profil</h4>
            <p>Ubah suasana portofolio kapan saja tanpa perlu ubah kode.</p>
          </div>
          <span className="hm-ws-cap-tag">Editor Visual</span>
        </div>

        <div className="hm-ws-editor-grid">
          <div className="hm-ws-editor-tile">
            <span className="hm-ws-tile-kicker">WALLPAPER &amp; TEMA</span>
            <strong>Ganti foto atau video latar</strong>
            <p>Unggah wallpaper baru + poster otomatis agar halaman pembuka tetap ringan.</p>
          </div>
          <div className="hm-ws-editor-tile">
            <span className="hm-ws-tile-kicker">EDITOR HALAMAN &amp; KANVAS</span>
            <strong>Atur posisi karya bebas</strong>
            <p>Khusus LeafThrough &amp; Infinite Canvas, geser posisi kartu &amp; halaman langsung.</p>
          </div>
          <div className="hm-ws-editor-tile">
            <span className="hm-ws-tile-kicker">PROFIL &amp; KONTAK</span>
            <strong>Bio, CV, dan tautan sosial</strong>
            <p>Perbarui pengalaman kerja, keahlian, email, dan kontak klien dalam hitungan detik.</p>
          </div>
          <div className="hm-ws-editor-tile">
            <span className="hm-ws-tile-kicker">DOMAIN PRIBADI</span>
            <strong>Panduan sambung .com / .id</strong>
            <p>Mulai dari alamat gratis, lalu pasang domain kustommu saat sudah siap.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="hm-ws-panel">
      <div className="hm-ws-panel-head">
        <div>
          <h4>Cadangan Data 1 Klik (Milikmu Sepenuhnya)</h4>
          <p>Unduh salinan lengkap data proyek &amp; profil dari database Cloudflare D1.</p>
        </div>
        <span className="hm-ws-cap-tag">Ekspor D1 JSON</span>
      </div>

      <div className="hm-ws-backup-box">
        <div className="hm-ws-backup-row">
          <Database size={16} strokeWidth={1.75} className="hm-icon-cobalt" aria-hidden="true" />
          <div>
            <strong>Snapshot Database D1</strong>
            <span>Berisi daftar proyek, profil, pengalaman, dan konfigurasi tampilan.</span>
          </div>
          <span className="hm-ws-badge-live">Siap unduh</span>
        </div>
        <div className="hm-ws-backup-row">
          <ShieldCheck size={16} strokeWidth={1.75} className="hm-icon-cobalt" aria-hidden="true" />
          <div>
            <strong>Tidak Terkunci di Vendor</strong>
            <span>Akun Cloudflare + R2 + D1 berada di bawah kontrolmu sendiri.</span>
          </div>
          <span className="hm-ws-badge-live">100% Milikmu</span>
        </div>
      </div>
    </div>
  );
}
