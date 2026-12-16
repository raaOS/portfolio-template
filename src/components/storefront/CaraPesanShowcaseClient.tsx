'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  CheckMark,
  Reveal,
  RevealGroup,
  RevealItem,
  SF_EASE,
  StorefrontScrollProgress,
} from './StorefrontMotion';

interface JourneyStep {
  num: string;
  shortTitle: string;
  title: string;
  owner: 'you' | 'us';
  ownerLabel: string;
  duration: string;
  body: string;
  tip: string;
  link?: { href: string; label: string };
}

const STEPS: JourneyStep[] = [
  {
    num: '01',
    shortTitle: 'Pilih gaya & coba demo',
    title: 'Coba demonya dulu sampai mantap',
    owner: 'you',
    ownerLabel: 'Bagian kamu',
    duration: '± 2 menit',
    body: 'Buka halaman beranda, klik tiap gaya tampilan, lalu coba langsung seperti pengunjung asli. Kamu bisa pilih satu atau beberapa gaya sekaligus. Pilihan masih bisa diubah sebelum website mulai dipasang.',
    tip: 'Belum yakin? Coba buka demonya dari HP dan laptop supaya kamu merasakan langsung tampilannya.',
    link: { href: '/', label: 'Buka demo di beranda' },
  },
  {
    num: '02',
    shortTitle: 'Isi data & bayar QRIS',
    title: 'Isi formulir singkat lalu bayar via QRIS',
    owner: 'you',
    ownerLabel: 'Bagian kamu',
    duration: '± 2 menit',
    body: 'Di halaman pemesanan, isi nama, email aktif, nomor WhatsApp, nama alamat web yang diinginkan, dan template pilihanmu. Setelah dikirim, kode QRIS langsung muncul untuk pembayaran.',
    tip: 'Simpan tautan status pesanan yang muncul setelah pembayaran untuk memantau progresnya kapan saja.',
    link: { href: '/checkout', label: 'Buka halaman pemesanan' },
  },
  {
    num: '03',
    shortTitle: 'Verifikasi pembayaran',
    title: 'Kami cek pembayaranmu secara manual',
    owner: 'us',
    ownerLabel: 'Bagian kami',
    duration: 'Maks 1×24 jam kerja',
    body: 'Tim kami memeriksa pembayaran yang masuk secara manual agar tidak ada kesalahan pesanan. Begitu terkonfirmasi, kami langsung mulai menyiapkan websitemu.',
    tip: 'Kalau butuh konfirmasi lebih cepat atau ada pertanyaan, kamu bisa langsung hubungi kami lewat WhatsApp di halaman pesanan.',
  },
  {
    num: '04',
    shortTitle: 'Pemasangan website',
    title: 'Kami siapkan akun & pasangkan semuanya',
    owner: 'us',
    ownerLabel: 'Bagian kami',
    duration: 'Di hari yang sama',
    body: 'Kamu tidak perlu membuat akun Cloudflare atau mengerti urusan server. Kami yang membuatkan akun khusus untuk websitemu dan memasang template sampai benar-benar online.',
    tip: 'Satu-satunya langkah yang kamu lakukan sendiri hanyalah mengaktifkan penyimpanan foto/video (karena layanan penyimpanan meminta verifikasi kartu/PayPal atas namamu). Kami pandu lewat tautan khusus.',
  },
  {
    num: '05',
    shortTitle: 'Website online & siap diisi',
    title: 'Terima akses ruang kelola & mulai isi karya',
    owner: 'you',
    ownerLabel: 'Website milikmu',
    duration: 'Langsung aktif',
    body: 'Kamu menerima alamat website beserta email & kata sandi untuk masuk ke ruang kelola. Dari sini kamu bebas mengisi profil, mengunggah karya, dan mengganti tampilan kapan saja tanpa biaya tambahan.',
    tip: 'Kami sertakan Panduan Klien langkah demi langkah supaya kamu tidak bingung saat pertama kali mengisi konten.',
    link: { href: '/panduan', label: 'Baca Panduan Klien' },
  },
];

const READINESS_ITEMS = [
  {
    id: 'email',
    label: 'Email aktif — untuk menerima alamat website dan akses ruang kelola.',
  },
  {
    id: 'wa',
    label: 'Nomor WhatsApp aktif — untuk kabar cepat saat websitemu sudah online.',
  },
  {
    id: 'no-account',
    label: 'Tenang: kamu tidak perlu membuat akun server/Cloudflare sendiri (kami yang buatkan).',
  },
  {
    id: 'card',
    label: 'Kartu atau PayPal atas namamu — opsional, hanya jika ingin mengaktifkan unggah foto/video gratis 10 GB.',
  },
  {
    id: 'content',
    label: 'Materi tulisan & foto karya — tidak wajib lengkap sekarang, boleh menyusul setelah website online.',
  },
] as const;

export function CaraPesanShowcaseClient() {
  const [activeStep, setActiveStep] = useState(0);
  const [checkedIds, setCheckedIds] = useState<string[]>(['no-account']);
  const reduced = useReducedMotion();

  const step = STEPS[activeStep] ?? STEPS[0];
  const progress = checkedIds.length / READINESS_ITEMS.length;

  const toggleReady = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <>
      <StorefrontScrollProgress />
      {/* Hero Editorial */}
      <header className="sf-hero">
        <Reveal immediate y={20}>
          <span className="sf-kicker">Cara Pesan</span>
          <h1 className="sf-display">
            Lima langkah singkat. Urusan teknis kami yang bereskan.
          </h1>
        </Reveal>
        <Reveal immediate delay={0.1} y={20}>
          <p className="sf-lead">
            Kamu tidak perlu paham koding, server, atau pendaftaran teknis yang rumit.
            Pilih gaya yang kamu suka, selesaikan pesanan, dan kami pasangkan sampai
            websitemu siap diisi karya.
          </p>
          <div className="lp-actions" style={{ marginTop: 18 }}>
            <Link href="/checkout" className="lp-btn lp-btn-primary">
              Mulai pesan sekarang <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/harga" className="lp-btn">
              Cek harga &amp; paket
            </Link>
          </div>
        </Reveal>
      </header>

      {/* 01: Interactive 5-Step Journey */}
      <section className="sf-section">
        <Reveal className="sf-section-head">
          <div>
            <span className="sf-section-num">01 / ALUR PEMESANAN</span>
            <h2 className="sf-h2">Klik tiap langkah untuk lihat detailnya</h2>
            <p className="sf-sub">
              Jelas mana yang kamu kerjakan dan mana yang kami tangani.
            </p>
          </div>
        </Reveal>

        <RevealGroup className="sf-journey" stagger={0.1}>
          <RevealItem>
            <LayoutGroup id="cara-pesan-steps">
            <div className="sf-step-nav" role="tablist" aria-label="Lima langkah pemesanan">
              {STEPS.map((item, idx) => {
                const active = idx === activeStep;
                return (
                  <button
                    key={item.num}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveStep(idx)}
                    className={`sf-step-btn ${active ? 'sf-step-btn-active' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="cara-pesan-step-bg"
                        className="sf-step-btn-bg"
                        aria-hidden="true"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                        }
                      />
                    )}
                    <span className="sf-step-num">{item.num}</span>
                    <span
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        flex: 1,
                        fontSize: 14,
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {item.shortTitle}
                    </span>
                    <span
                      style={{
                        position: 'relative',
                        zIndex: 1,
                        fontSize: 11,
                        fontWeight: 600,
                        opacity: 0.65,
                      }}
                    >
                      {item.owner === 'us' ? 'Kami' : 'Kamu'}
                    </span>
                  </button>
                );
              })}
            </div>
            </LayoutGroup>
          </RevealItem>

          <RevealItem>
            <AnimatePresence mode="wait">
            <motion.div
              key={step.num}
              role="tabpanel"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reduced ? 0 : 0.2, ease: SF_EASE }}
              className="sf-step-detail"
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <span
                    className={`sf-owner-badge ${
                      step.owner === 'us' ? 'sf-owner-badge-us' : 'sf-owner-badge-you'
                    }`}
                  >
                    Langkah {step.num} · {step.ownerLabel}
                  </span>
                  <span
                    style={{
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 12,
                      color: 'var(--lp-muted)',
                    }}
                  >
                    Estimasi: {step.duration}
                  </span>
                </div>

                <h3
                  style={{
                    margin: '0 0 10px',
                    fontSize: 22,
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    lineHeight: 1.2,
                  }}
                >
                  {step.title}
                </h3>

                <p className="lp-p" style={{ fontSize: 15 }}>
                  {step.body}
                </p>

                <div className="lp-note" style={{ marginTop: 14 }}>
                  {step.tip}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingTop: 14,
                  borderTop: '1px solid var(--lp-border)',
                }}
              >
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    disabled={activeStep === 0}
                    onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                    className="lp-btn"
                    style={{
                      cursor: activeStep === 0 ? 'not-allowed' : 'pointer',
                      opacity: activeStep === 0 ? 0.4 : 1,
                    }}
                  >
                    <ArrowLeft size={14} aria-hidden="true" /> Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={activeStep === STEPS.length - 1}
                    onClick={() => setActiveStep((s) => Math.min(STEPS.length - 1, s + 1))}
                    className="lp-btn"
                    style={{
                      cursor: activeStep === STEPS.length - 1 ? 'not-allowed' : 'pointer',
                      opacity: activeStep === STEPS.length - 1 ? 0.4 : 1,
                    }}
                  >
                    Berikutnya <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>

                {step.link && (
                  <Link href={step.link.href} className="lp-btn lp-btn-primary">
                    {step.link.label} <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </motion.div>
            </AnimatePresence>
          </RevealItem>
        </RevealGroup>
      </section>

      {/* 02: Interactive Readiness Checklist + Media Clarification */}
      <section className="sf-section">
        <Reveal>
          <span className="sf-section-num">02 / CEK KESIAPAN</span>
        </Reveal>
        <RevealGroup className="sf-split" style={{ marginTop: 12 }} stagger={0.12}>
          <RevealItem className="sf-panel">
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 10,
              }}
            >
              <h2 className="lp-h2" style={{ margin: 0 }}>
                Yang perlu kamu siapkan
              </h2>
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--lp-accent)',
                }}
              >
                {checkedIds.length}/{READINESS_ITEMS.length} siap
              </span>
            </div>

            <div className="sf-progress-track" aria-hidden="true" style={{ marginBottom: 16 }}>
              <motion.div
                className="sf-progress-bar"
                initial={false}
                animate={{ scaleX: progress }}
                transition={{ duration: reduced ? 0 : 0.28, ease: SF_EASE }}
              />
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {READINESS_ITEMS.map((item) => {
                const done = checkedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={done}
                    onClick={() => toggleReady(item.id)}
                    className={`sf-ready-item ${done ? 'sf-ready-item-done' : ''}`}
                  >
                    <span
                      className="sf-checkbox"
                      aria-hidden="true"
                      style={
                        done
                          ? { borderColor: 'var(--lp-accent)', background: 'var(--lp-accent)' }
                          : undefined
                      }
                    >
                      {done && <CheckMark />}
                    </span>
                    <span style={{ textDecoration: done ? 'line-through' : 'none' }}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </RevealItem>

          <RevealItem className="sf-panel sf-panel-dark" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
            <div>
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 11,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(244, 241, 236, 0.55)',
                }}
              >
                Info penting
              </span>
              <h2 className="lp-h2" style={{ marginTop: 8, color: '#ffffff' }}>
                Belum punya kartu untuk penyimpanan foto/video?
              </h2>
              <p style={{ fontSize: 14.5, lineHeight: 1.7 }}>
                Tidak masalah. Websitemu tetap bisa kami nyalakan lebih dulu agar langsung
                punya alamat aktif dan bisa kamu isi profil, pengalaman, keahlian, serta kontak.
              </p>
              <p style={{ fontSize: 14.5, lineHeight: 1.7, marginBottom: 0 }}>
                Nanti kapan pun kamu sudah siap menambahkan kartu atau PayPal ke akun
                pribadimu untuk mengaktifkan penyimpanan gratis 10 GB, fitur unggah foto
                &amp; video langsung aktif lewat tautan panduan khusus.
              </p>
            </div>

            <div
              style={{
                paddingTop: 16,
                borderTop: '1px solid rgba(244, 241, 236, 0.14)',
              }}
            >
              <p style={{ fontSize: 13.5, margin: '0 0 12px' }}>
                Setelah online, kamu bebas mengubah isi website kapan saja tanpa biaya tambahan.
              </p>
              <Link href="/panduan" className="sf-btn-outline-light">
                Lihat Panduan Klien <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </RevealItem>
        </RevealGroup>
      </section>

      {/* Bottom CTA */}
      <Reveal className="sf-cta-bar">
        <div>
          <h2 className="sf-h2" style={{ color: '#ffffff' }}>
            Siap punya portofolio yang beda dari yang lain?
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'rgba(244, 241, 236, 0.78)' }}>
            Pesan sekarang — pembayaran via QRIS, diproses maksimal 1×24 jam kerja.
          </p>
        </div>
        <div className="lp-actions" style={{ marginTop: 0 }}>
          <Link href="/checkout" className="sf-btn-light">
            Mulai pesan <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/fitur" className="sf-btn-outline-light">
            Lihat semua fitur
          </Link>
        </div>
      </Reveal>
    </>
  );
}
