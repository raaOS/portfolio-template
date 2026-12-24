'use client';

// ─── HelloIntro: layar pembuka animasi lottie HELLO ────────────────────────
// Dipakai template spatial-gallery & infinite-canvas (permintaan owner
// v1.3.36): animasi HELLO diputar sampai SELESAI satu putaran penuh, baru
// overlay fade-out dan menampilkan halaman utama. Varian `hello orange`
// dipakai karena kontras di latar gelap (varian "hitam" hanya untuk latar
// terang). Lottie dimuat via dynamic import ssr:false — pola sama dengan
// OS Desktop StartScreen & infinite-canvas (CanvasControls).

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useIsEmbedded } from '@/hooks/useIsEmbedded';
import helloAnimationData from '../../../public/lottie/hello orange.json';

const Lottie = dynamic(() => import('lottie-react'), { ssr: false });

interface HelloIntroProps {
  /**
   * Kondisi tambahan dari pemakai (opsional): intro baru mulai sembunyi
   * setelah animasi minimal satu putaran penuh SEKALIGUS kondisi ini true —
   * mis. spatial-gallery memakainya untuk scene 3D yang sudah siap, supaya
   * pengunjung tidak disuguhi layar hitam setelah intro. Default true.
   */
  ready?: boolean;
  /**
   * Izinkan animasi tetap berjalan di dalam iframe (mis. demo live storefront
   * saat Loader Animasi diaktifkan eksplisit, atau pratinjau Workspace).
   * Default false menjaga perilaku lama intro bawaan agar tidak menutupi iframe.
   */
  allowEmbedded?: boolean;
  /** Dipanggil setelah overlay selesai memudar sepenuhnya. */
  onDone?: () => void;
}

const FADE_MS = 700;

export function HelloIntro({
  ready = true,
  allowEmbedded = false,
  onDone,
}: HelloIntroProps) {
  const isEmbedded = useIsEmbedded();
  const skipForEmbed = isEmbedded && !allowEmbedded;
  const [completedOnce, setCompletedOnce] = useState(false);
  const [gone, setGone] = useState(false);

  // Animasi loop=true (tetap hidup selagi menunggu ready); onComplete /
  // onLoopComplete terpicu di akir setiap putaran → satu putaran penuh selesai.
  const markCompleted = () => setCompletedOnce(true);

  // Turunan: mulai fade-out setelah satu putaran penuh SEKALIGUS konten siap.
  const leaving = completedOnce && ready;

  useEffect(() => {
    if (skipForEmbed || !leaving) return;
    const t = setTimeout(() => {
      setGone(true);
      onDone?.();
    }, FADE_MS);
    return () => clearTimeout(t);
  }, [skipForEmbed, leaving, onDone]);

  // Saat dibuka di dalam iframe demo live storefront (tanpa allowEmbedded),
  // langsung tampilkan konten tanpa memutar layar hitam HELLO selama beberapa detik.
  if (skipForEmbed || gone) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="hello-intro"
      className="pointer-events-none fixed inset-0 z-[200] flex items-center justify-center bg-black"
      style={{ opacity: leaving ? 0 : 1, transition: `opacity ${FADE_MS / 1000}s ease` }}
    >
      <div className="w-[min(72vw,440px)]">
        <Lottie
          animationData={helloAnimationData}
          loop
          autoplay
          onComplete={markCompleted}
          onLoopComplete={markCompleted}
        />
      </div>
    </div>
  );
}

export default HelloIntro;
