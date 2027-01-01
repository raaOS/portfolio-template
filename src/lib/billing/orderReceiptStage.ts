/** Tahap struk pembeli: 4 langkah bayar, refund di jalur terpisah. */

export type ReceiptPath = 'bayar' | 'refund';

export type ReceiptStageId =
  | 'bayar'
  | 'dicek'
  | 'siap'
  | 'batal'
  | 'refund-proses'
  | 'refund-selesai'
  | 'kedaluwarsa';

export interface ReceiptStageInput {
  status: string;
  site_url?: string | null;
  qris_detected_at?: string | null;
  payment_proof_url?: string | null;
  refund_required?: number | null;
  refunded_at?: string | null;
}

export interface ReceiptStage {
  id: ReceiptStageId;
  path: ReceiptPath;
  /** Indeks langkah aktif, 0-based. */
  stepIndex: number;
  steps: string[];
  title: string;
  detail: string;
  showPayTools: boolean;
}

export type ReceiptTone = 'amber' | 'emerald' | 'rose';

/** Warna kertas mengikuti tahap. Dicek tetap amber: bayar terdeteksi, situs belum online. */
export function resolveReceiptTone(stage: ReceiptStage): ReceiptTone {
  if (stage.id === 'siap' || stage.id === 'refund-selesai') return 'emerald';
  if (stage.path === 'refund' || stage.id === 'kedaluwarsa') return 'rose';
  return 'amber';
}

export function receiptHeaderSubtitle(stage: ReceiptStage): string {
  if (stage.id === 'bayar') return 'Selesaikan pembayaran sesuai nominal hingga 3 digit terakhir';
  if (stage.id === 'dicek') return 'Pembayaran sedang dicek. Jangan bayar ulang.';
  if (stage.id === 'siap') return 'Situs sudah online. Buka alamat di struk ini.';
  if (stage.id === 'kedaluwarsa') return 'Batas bayar sudah lewat. QRIS lama tidak dipakai.';
  if (stage.id === 'refund-selesai') return 'Pengembalian dana sudah dicatat.';
  if (stage.id === 'refund-proses') return 'Pesanan dibatalkan. Refund diproses manual jika sudah bayar.';
  return 'Struk ini tidak lagi berlaku untuk pembayaran';
}

export function receiptTotalNote(stage: ReceiptStage): string {
  if (stage.id === 'siap') return 'Lunas terverifikasi';
  if (stage.id === 'dicek') return 'Menunggu cek admin';
  if (stage.id === 'refund-selesai') return 'Refund selesai';
  if (stage.path === 'refund') return 'Tagihan dibatalkan';
  if (stage.id === 'kedaluwarsa') return 'Batas bayar lewat';
  return 'Sesuai 3 digit terakhir';
}

const PAY_STEPS = ['Pesanan', 'Bayar', 'Dicek', 'Siap'];
const REFUND_STEPS = ['Dibatalkan', 'Refund diproses', 'Refund selesai'];

export function resolveReceiptStage(order: ReceiptStageInput): ReceiptStage {
  if (order.status === 'canceled') {
    const refundNeeded = Number(order.refund_required) === 1;
    const refundDone = Boolean(order.refunded_at?.trim());
    if (refundNeeded && refundDone) {
      return {
        id: 'refund-selesai',
        path: 'refund',
        stepIndex: 2,
        steps: REFUND_STEPS,
        title: 'Refund selesai',
        detail:
          'Pengembalian dana sudah dicatat. Jika dana belum masuk, chat admin dengan Order ID dan nominal di struk ini.',
        showPayTools: false,
      };
    }
    if (refundNeeded) {
      return {
        id: 'refund-proses',
        path: 'refund',
        stepIndex: 1,
        steps: REFUND_STEPS,
        title: 'Refund diproses',
        detail:
          'Pesanan dibatalkan. Jika Anda sudah membayar, pengembalian dana diproses manual. Chat admin dengan Order ID dan nominal di struk ini.',
        showPayTools: false,
      };
    }
    return {
      id: 'batal',
      path: 'refund',
      stepIndex: 0,
      steps: REFUND_STEPS,
      title: 'Pesanan dibatalkan',
      detail: 'Struk ini tidak lagi dipakai untuk membayar. Buat pesanan baru jika masih ingin lanjut.',
      showPayTools: false,
    };
  }

  if (order.status === 'expired') {
    return {
      id: 'kedaluwarsa',
      path: 'bayar',
      stepIndex: 1,
      steps: PAY_STEPS,
      title: 'Batas bayar lewat',
      detail:
        'QRIS lama tidak dipakai. Jika sudah terlanjur transfer, unggah bukti untuk dicek manual. Jika belum bayar, buat pesanan baru.',
      showPayTools: false,
    };
  }

  if (order.status === 'activated' && order.site_url?.trim()) {
    return {
      id: 'siap',
      path: 'bayar',
      stepIndex: 3,
      steps: PAY_STEPS,
      title: 'Website siap',
      detail: 'Situs sudah online. Buka alamat di struk ini dari perangkat mana pun.',
      showPayTools: false,
    };
  }

  if (order.status === 'activated' || order.status === 'activating') {
    return {
      id: 'dicek',
      path: 'bayar',
      stepIndex: 2,
      steps: PAY_STEPS,
      title: 'Sedang dicek',
      detail:
        'Pembayaran diterima. Website sedang disiapkan, biasanya paling lambat 1×24 jam kerja. Alamat dikirim setelah situs benar-benar bisa dibuka.',
      showPayTools: false,
    };
  }

  if (order.status === 'waiting_verification') {
    const detected = Boolean(order.qris_detected_at?.trim());
    return {
      id: 'dicek',
      path: 'bayar',
      stepIndex: 2,
      steps: PAY_STEPS,
      title: 'Sedang dicek',
      detail: detected
        ? 'Pembayaran terdeteksi. Jangan bayar ulang. Admin sedang cek, biasanya paling lambat 1×24 jam.'
        : 'Bukti diterima. Jangan bayar ulang. Admin sedang cek mutasi.',
      showPayTools: false,
    };
  }

  return {
    id: 'bayar',
    path: 'bayar',
    stepIndex: 1,
    steps: PAY_STEPS,
    title: 'Menunggu bayar',
    detail:
      'Transfer tepat sesuai nominal, termasuk 3 digit terakhir. Setelah bayar, tunggu struk tahap berikutnya. Tidak perlu unggah dulu.',
    showPayTools: true,
  };
}
