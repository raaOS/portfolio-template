'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Check, Plus } from 'lucide-react';
import { formatIdr } from '@/constants/pricing';
import { resolveBundlePercent, type BundleTier } from '@/lib/services/checkoutPricing';
import {
  CheckMark,
  Reveal,
  RevealGroup,
  RevealItem,
  SF_EASE,
  StorefrontScrollProgress,
} from './StorefrontMotion';
import { VacationModeBanner } from './VacationModeBanner';
import type { VacationModeConfig } from '@/lib/services/vacationModeService';

const TEMPLATE_OPTIONS = [
  {
    id: 'os-desktop',
    name: 'OS Desktop',
    desc: 'Portofolio bergaya komputer Mac lengkap dengan jendela & dock.',
  },
  {
    id: 'infinite-canvas',
    name: 'Infinite Canvas',
    desc: 'Papan pameran bebas geser & zoom dengan editor tata letak.',
  },
  {
    id: 'spatial-gallery',
    name: 'Spatial Gallery',
    desc: 'Galeri pameran melingkar 3D yang imersif.',
  },
  {
    id: 'leafthrough',
    name: 'LeafThrough',
    desc: 'Majalah 3D yang bisa dibalik dengan editor hingga 24 halaman.',
  },
] as const;

const INCLUDED_PILLARS = [
  {
    title: 'Setup & pemasangan dibantu sampai online',
    body: 'Kamu tidak perlu utak-atik server atau daftar teknis. Kami yang menyiapkan akun, database, dan memasang websitemu sampai siap pakai.',
  },
  {
    title: 'Ruang kelola mandiri di browser',
    body: 'Ganti teks, tambah karya, ubah warna, atau perbarui kontak kapan saja langsung dari browser — tanpa biaya tambahan.',
  },
  {
    title: 'Website & data milikmu sendiri',
    body: 'Seluruh isi dan file websitemu berada di akun pribadimu, bukan menumpang di server kami.',
  },
  {
    title: 'Panduan lengkap + bantuan',
    body: 'Tersedia panduan klien berbahasa Indonesia langkah demi langkah, plus bantuan jika kamu menemui kendala.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Apakah ada biaya langganan bulanan?',
    a: 'Tidak ada langganan ke kami. Kamu cukup bayar sekali sesuai paket yang dipilih. Websitemu berjalan di layanan gratis Cloudflare yang kuotanya sangat lega untuk portofolio pribadi. Biaya pihak ketiga hanya mungkin muncul kalau suatu saat kunjungan websitemu melonjak sangat tinggi melewati batas gratis — dan itu ditagih langsung oleh penyedia layanan, bukan oleh kami.',
  },
  {
    q: 'Apakah saya harus membuat akun Cloudflare sendiri?',
    a: 'Tidak perlu. Kami yang membuatkan email dan akun khusus untuk websitemu, lalu memasang semuanya sampai online. Kamu tinggal menerima akses ruang kelola untuk mulai mengisi karya.',
  },
  {
    q: 'Apakah wajib punya kartu kredit atau PayPal?',
    a: 'Untuk menjalankan website dan menyimpan tulisan/data: tidak wajib, sepenuhnya gratis tanpa kartu. Kartu atau PayPal hanya diminta oleh Cloudflare jika kamu ingin mengaktifkan penyimpanan foto & video (gratis 10 GB/bulan). Kalau belum siap, websitemu tetap bisa online lebih dulu, dan unggah foto/video bisa diaktifkan kapan saja nanti.',
  },
  {
    q: 'Bisa pakai nama domain sendiri (.com atau .id)?',
    a: 'Bisa. Saat pertama kali jadi, websitemu langsung aktif di alamat gratis bawaan. Kalau kamu punya domain sendiri, tinggal sambungkan di akun yang sama — panduannya sudah kami siapkan.',
  },
  {
    q: 'Berapa lama sampai website saya online?',
    a: 'Paling lambat 1×24 jam kerja setelah pembayaran terverifikasi. Begitu selesai, kami langsung mengirimkan alamat website beserta akses login ruang kelola ke email & WhatsApp kamu.',
  },
  {
    q: 'Apakah saya bisa ganti-ganti gaya template nanti?',
    a: 'Kalau kamu membeli lebih dari satu gaya template, kamu bisa bebas berpindah gaya langsung dari Workspace tanpa kehilangan data proyek, profil, atau pengalaman yang sudah kamu isi. Paket bundel berlaku untuk 1 website/domain (1 pemilik) agar bisa berganti tampilan, bukan untuk dibagi ke beberapa website atau orang berbeda.',
  },
  {
    q: 'Bagaimana kalau saya ingin membatalkan atau refund?',
    a: 'Bisa. Sebelum website diaktifkan, kamu dapat membatalkan pesanan lewat WhatsApp atau email. Setelah website online, berlaku garansi 7 hari refund penuh jika website tidak sesuai deskripsi pesanan atau mengalami kendala teknis yang tidak berhasil kami perbaiki dalam 3×24 jam. Detail lengkap ada di Syarat & Ketentuan.',
  },
] as const;

export function HargaShowcaseClient({
  basePrice,
  bundleTiers,
  vacationMode,
}: {
  basePrice: number;
  bundleTiers: BundleTier[];
  vacationMode?: VacationModeConfig | null;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(['os-desktop']);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const reduced = useReducedMotion();

  const toggleTemplate = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        // Minimal 1 template tetap terpilih supaya total selalu bermakna.
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const count = selectedIds.length;
  const subtotal = basePrice * count;
  const bundlePercent = resolveBundlePercent(bundleTiers, count);
  const discountAmount = Math.round((subtotal * bundlePercent) / 100);
  const finalTotal = Math.max(0, subtotal - discountAmount);

  const checkoutHref =
    count === 1
      ? `/checkout?template=${encodeURIComponent(selectedIds[0])}`
      : count > 1
        ? `/checkout?templates=${selectedIds.map(encodeURIComponent).join(',')}`
        : '/checkout';

  const bestTier = [...bundleTiers].sort((a, b) => b.percent - a.percent)[0];

  return (
    <>
      {/* Hero Editorial */}
      <StorefrontScrollProgress />
      <header className="sf-hero">
        <Reveal immediate y={20}>
          <span className="sf-kicker">Harga Transparan</span>
          <h1 className="sf-display">Bayar sekali. Website jadi milikmu.</h1>
        </Reveal>
        <Reveal immediate delay={0.1} y={20}>
          <p className="sf-lead">
            Tidak ada biaya langganan bulanan ke kami dan tidak ada potongan tersembunyi.
            Kamu beli satu atau beberapa gaya template sekali saja, lalu kami pasangkan
            sampai online di akun pribadimu.
          </p>
        </Reveal>
      </header>

      <VacationModeBanner vacationMode={vacationMode} />

      {/* 01: Kalkulator Paket Interaktif */}
      <section className="sf-section">
        <Reveal className="sf-section-head">
          <div>
            <span className="sf-section-num">01 / SIMULASI PAKET</span>
            <h2 className="sf-h2">Pilih gaya yang kamu mau, lihat langsung totalnya</h2>
            <p className="sf-sub">
              Harga satuan <strong>{formatIdr(basePrice)}</strong> per gaya template.
              {bestTier
                ? ` Ambil beberapa gaya sekaligus bisa lebih hemat hingga ${bestTier.percent}%.`
                : ''}
            </p>
          </div>
          {count < TEMPLATE_OPTIONS.length && (
            <button
              type="button"
              onClick={() => setSelectedIds(TEMPLATE_OPTIONS.map((t) => t.id))}
              className="lp-btn"
              style={{ cursor: 'pointer' }}
            >
              Pilih semua ({TEMPLATE_OPTIONS.length} gaya)
            </button>
          )}
        </Reveal>

        <div className="sf-pricing-layout">
          <RevealGroup className="sf-tpl-picker" stagger={0.07}>
            <div
              role="group"
              aria-label="Pilih template untuk simulasi harga"
              style={{ display: 'contents' }}
            >
              {TEMPLATE_OPTIONS.map((tpl) => {
                const checked = selectedIds.includes(tpl.id);
                return (
                  <RevealItem key={tpl.id}>
                    <button
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggleTemplate(tpl.id)}
                      className={`sf-tpl-option ${checked ? 'sf-tpl-option-selected' : ''}`}
                      style={{ width: '100%' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <span className="sf-checkbox" aria-hidden="true">
                          {checked && <CheckMark />}
                        </span>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
                            {tpl.name}
                          </div>
                          <div style={{ marginTop: 2, fontSize: 13, color: 'var(--lp-muted)' }}>
                            {tpl.desc}
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          flexShrink: 0,
                          fontSize: 13,
                          fontWeight: 700,
                          color: 'var(--lp-ink)',
                        }}
                      >
                        {formatIdr(basePrice)}
                      </span>
                    </button>
                  </RevealItem>
                );
              })}
            </div>
          </RevealGroup>

          <Reveal delay={0.12}>
            <aside className="sf-summary-box" aria-live="polite">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 11,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(244, 241, 236, 0.6)',
                }}
              >
                {count} template dipilih
              </span>
              {bundlePercent > 0 && (
                <span className="sf-summary-pill">Hemat {bundlePercent}%</span>
              )}
            </div>

            <div style={{ marginTop: 14 }}>
              {discountAmount > 0 && (
                <div className="sf-summary-strike">{formatIdr(subtotal)}</div>
              )}
              <motion.div
                key={finalTotal}
                initial={reduced ? false : { opacity: 0.4, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0 : 0.18, ease: SF_EASE }}
                className="sf-summary-price"
              >
                {formatIdr(finalTotal)}
              </motion.div>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: 13,
                  color: 'rgba(244, 241, 236, 0.7)',
                }}
              >
                Sekali bayar · tanpa langganan bulanan
                {discountAmount > 0 ? ` · potongan ${formatIdr(discountAmount)}` : ''}
              </p>
            </div>

            <ul
              className="sf-checklist"
              style={{
                marginTop: 20,
                paddingTop: 18,
                borderTop: '1px solid rgba(244, 241, 236, 0.14)',
              }}
            >
              <li style={{ color: 'rgba(244, 241, 236, 0.88)' }}>
                <Check size={15} style={{ flexShrink: 0, marginTop: 3, color: '#CDF22B' }} aria-hidden="true" />
                <span>Dipasangkan sampai online (maks 1×24 jam kerja)</span>
              </li>
              <li style={{ color: 'rgba(244, 241, 236, 0.88)' }}>
                <Check size={15} style={{ flexShrink: 0, marginTop: 3, color: '#CDF22B' }} aria-hidden="true" />
                <span>Ruang kelola isi website sendiri tanpa batas</span>
              </li>
              <li style={{ color: 'rgba(244, 241, 236, 0.88)' }}>
                <Check size={15} style={{ flexShrink: 0, marginTop: 3, color: '#CDF22B' }} aria-hidden="true" />
                <span>Garansi 7 hari sesuai Syarat &amp; Ketentuan</span>
              </li>
            </ul>

            <div style={{ display: 'grid', gap: 8, marginTop: 22 }}>
              <Link href={checkoutHref} className="sf-btn-light">
                Lanjut pesan sekarang <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/" className="sf-btn-outline-light">
                Coba demo di beranda
              </Link>
            </div>
            </aside>
          </Reveal>
        </div>
      </section>

      {/* 02: Yang Sudah Termasuk */}
      <section className="sf-section">
        <Reveal>
          <span className="sf-section-num">02 / ISI PAKET</span>
          <h2 className="sf-h2">Yang sudah termasuk dalam sekali bayar</h2>
        </Reveal>
        <RevealGroup className="sf-feature-grid" stagger={0.08}>
          {INCLUDED_PILLARS.map((item) => (
            <RevealItem key={item.title} className="sf-feature-cell">
              <h3 className="sf-feature-title" style={{ marginBottom: 6 }}>
                {item.title}
              </h3>
              <p className="sf-feature-desc">{item.body}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      {/* 03: Transparansi Layanan Pendukung */}
      <section className="sf-section">
        <Reveal>
          <span className="sf-section-num">03 / BIAYA LAYANAN PENDUKUNG</span>
          <h2 className="sf-h2">Apa adanya soal hosting &amp; penyimpanan</h2>
          <p className="sf-sub" style={{ marginBottom: 18 }}>
            Websitemu berjalan di layanan cloud gratis (Cloudflare) atas akun pribadimu.
            Berikut rincian jujurnya supaya kamu tidak bingung:
          </p>
        </Reveal>

        <Reveal delay={0.08} className="sf-table-wrap">
          <table className="lp-table">
            <thead>
              <tr>
                <th scope="col">Bagian</th>
                <th scope="col">Kegunaannya</th>
                <th scope="col">Biaya</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Server website</strong>
                </td>
                <td>Menjalankan websitemu agar bisa dibuka cepat dari mana saja</td>
                <td>Gratis (kapasitas sangat lega untuk portofolio pribadi)</td>
              </tr>
              <tr>
                <td>
                  <strong>Penyimpanan teks &amp; data</strong>
                </td>
                <td>Menyimpan tulisan profil, daftar karya, pengalaman, dan pesan</td>
                <td>Gratis tanpa kartu</td>
              </tr>
              <tr>
                <td>
                  <strong>Penyimpanan foto &amp; video</strong>
                </td>
                <td>Menyimpan gambar karya, foto profil, dan video</td>
                <td>
                  Gratis 10 GB/bulan — <strong>butuh verifikasi kartu/PayPal</strong> di akunmu
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Nama domain pribadi</strong>
                </td>
                <td>Alamat kustom seperti namamu.com atau namamu.id (opsional)</td>
                <td>Sesuai harga penyedia domain pilihanmu</td>
              </tr>
            </tbody>
          </table>
        </Reveal>

        <Reveal delay={0.12}>
          <div className="lp-note" style={{ marginTop: 14 }}>
            <strong>Belum siap memasukkan kartu/PayPal?</strong> Tidak masalah. Website
            tetap bisa langsung kami online-kan dulu, dan fitur unggah foto/video bisa
            kamu aktifkan kapan saja nanti lewat panduan khusus. Kami tidak pernah memakai
            kartu kami di akun klien.
          </div>
        </Reveal>
      </section>

      {/* 04: FAQ Interaktif */}
      <section className="sf-section">
        <Reveal>
          <span className="sf-section-num">04 / TANYA JAWAB</span>
          <h2 className="sf-h2" id="harga-faq" style={{ marginBottom: 18 }}>
            Pertanyaan yang paling sering ditanyakan
          </h2>
        </Reveal>

        <RevealGroup className="sf-faq-list" stagger={0.06}>
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <RevealItem key={item.q} className="sf-faq-item">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="sf-faq-trigger"
                >
                  <span>{item.q}</span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: reduced ? 0 : 0.18, ease: SF_EASE }}
                    style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--lp-muted)' }}
                  >
                    <Plus size={18} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={reduced ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: reduced ? 0 : 0.22, ease: SF_EASE }}
                      className="sf-faq-body"
                    >
                      <p>{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </RevealItem>
            );
          })}
        </RevealGroup>
      </section>

      {/* Bottom CTA */}
      <Reveal className="sf-cta-bar">
        <div>
          <h2 className="sf-h2" style={{ color: '#ffffff' }}>
            Masih ingin tahu alur pemesanannya?
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'rgba(244, 241, 236, 0.78)' }}>
            Lihat 5 langkah singkat dari pilih gaya sampai websitemu siap dibagikan.
          </p>
        </div>
        <div className="lp-actions" style={{ marginTop: 0 }}>
          <Link href="/cara-pesan" className="sf-btn-light">
            Lihat cara pesan <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/syarat-ketentuan" className="sf-btn-outline-light">
            Syarat &amp; Ketentuan
          </Link>
        </div>
      </Reveal>
    </>
  );
}
