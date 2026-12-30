'use client';

import React, { useState, useEffect, use, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { buildWhatsAppLink } from '@/utils/whatsappLink';
import {
  Copy,
  Check,
  UploadCloud,
  MessageCircle,
  RefreshCw,
  AlertCircle,
  Laptop,
  Clock,
  Landmark,
  Printer,
  ShieldAlert,
  Link2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  receiptHeaderSubtitle,
  receiptTotalNote,
  resolveReceiptStage,
  resolveReceiptTone,
} from '@/lib/billing/orderReceiptStage';
import ReceiptStageBar from './ReceiptStageBar';

interface OrderData {
  id: string;
  desired_slug: string;
  buyer_name: string;
  buyer_email: string;
  buyer_whatsapp: string;
  amount: number;
  /** Rincian multi-template (v1.3.93) — order lama bisa kosong. */
  subtotal?: number | null;
  discount_total?: number | null;
  coupon_code?: string | null;
  payment_method: string;
  payment_proof_url?: string | null;
  qris_detected_at?: string | null;
  is_test?: number | null;
  cancel_reason?: string | null;
  refund_required?: number | null;
  refunded_at?: string | null;
  terms_accepted_at?: string | null;
  /** Diisi portal onboarding setelah deploy sukses — `activated` saja belum berarti online. */
  site_url?: string | null;
  provisioned_at?: string | null;
  status: string;
  expires_at: string;
  /** Dibutuhkan untuk countdown auto-cancel order waiting_verification (updated_at + 7 hari). */
  updated_at?: string | null;
  created_at: string;
}

interface OrderItemData {
  template_id: string;
  template_name: string | null;
  list_price: number;
  discount_amount: number;
  final_price: number;
}

interface PublicQRISAccount {
  id: string;
  label: string;
  imageUrl: string;
  isActive: boolean;
  hasDynamicPayload: boolean;
}

interface PaymentInfo {
  qrisImageUrl: string;
  qrisAccounts?: PublicQRISAccount[];
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  paymentInstructions: string;
  verificationHours: string;
  adminWhatsapp: string;
  isActive: boolean;
}

interface DynamicQRISAccountItem {
  id: string;
  label: string;
  imageUrl?: string;
  qrisPayload?: string;
}

export default function OrderDetailsPage({ params }: { params: Promise<{ orderId: string }> }) {
  const resolvedParams = use(params);
  const orderId = resolvedParams.orderId;
  const searchParams = useSearchParams();
  const accessToken = useMemo(() => searchParams.get('token') || '', [searchParams]);

  const [order, setOrder] = useState<OrderData | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItemData[]>([]);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [dynamicQrisAccounts, setDynamicQrisAccounts] = useState<DynamicQRISAccountItem[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [receiptAnimationRun, setReceiptAnimationRun] = useState(0);
  const printedStageRef = useRef<string | null>(null);

  const [proofUrl, setProofUrl] = useState('');
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofFeedback, setProofFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProofFile, setUploadingProofFile] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  // M1: countdown batas bayar live (update 1 detik). Timer hanya aktif saat
  // status yang benar-benar menampilkan countdown — hemat CPU/baterai di device
  // lemah/mobile (tidak ada re-render 1x/detik saat status terminal).
  const [now, setNow] = useState<number>(() => Date.now());
  const needsCountdown = order?.status === 'pending_payment';
  useEffect(() => {
    if (!needsCountdown) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [needsCountdown]);

  const fetchOrder = useCallback(async () => {
    try {
      const tokenParam = accessToken ? `?token=${encodeURIComponent(accessToken)}` : '';
      const res = await fetch(`/api/billing/orders/${orderId}${tokenParam}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Pesanan tidak ditemukan');
      }
      setOrder(data.order);
      setOrderItems(Array.isArray(data.items) ? data.items : []);
      if (
        typeof data.order.payment_proof_url === 'string' &&
        data.order.payment_proof_url &&
        !data.order.payment_proof_url.startsWith('/r2/orders/')
      ) {
        setProofUrl(data.order.payment_proof_url);
      }
    } catch (fetchError: unknown) {
      setError(fetchError instanceof Error ? fetchError.message : 'Gagal memuat detail pesanan');
    } finally {
      setLoading(false);
    }
  }, [orderId, accessToken, setProofUrl]);

  const receiptStage = order ? resolveReceiptStage(order) : null;
  const receiptStageId = receiptStage?.id ?? null;

  useEffect(() => {
    if (!receiptStageId) return;
    if (printedStageRef.current && printedStageRef.current !== receiptStageId) {
      setReceiptAnimationRun((run) => run + 1);
    }
    printedStageRef.current = receiptStageId;
  }, [receiptStageId]);

  const isTerminalStatus =
    order?.status === 'activated' || order?.status === 'canceled' || order?.status === 'expired';

  useEffect(() => {
    if (isTerminalStatus) return;

    const initialFetch = window.setTimeout(() => void fetchOrder(), 0);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void fetchOrder();
    }, 10000);
    const handleVisibility = () => {
      if (!document.hidden) void fetchOrder();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearTimeout(initialFetch);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchOrder, isTerminalStatus]);

  // Fetch payment config and dynamic QRIS accounts
  useEffect(() => {
    (async () => {
      const tokenParam = accessToken ? `?token=${encodeURIComponent(accessToken)}` : '';
      try {
        const [infoRes, qrisRes] = await Promise.all([
          fetch('/api/billing/payment-info'),
          fetch(`/api/billing/orders/${orderId}/qris${tokenParam}`)
        ]);

        const infoData = await infoRes.json();
        if (infoData.success) {
          setPaymentInfo(infoData);
        }

        const qrisData = await qrisRes.json();
        if (qrisData.success && qrisData.enabled && Array.isArray(qrisData.accounts)) {
          setDynamicQrisAccounts(qrisData.accounts);
          setSelectedAccountId(qrisData.selectedAccountId || qrisData.accounts[0]?.id || '');
        }
      } catch {
        // Fallback
      }
    })();
  }, [orderId, accessToken]);

  const copyTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const timers = copyTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const scheduleCopyReset = (key: string, reset: () => void) => {
    if (copyTimersRef.current[key]) {
      clearTimeout(copyTimersRef.current[key]);
    }
    copyTimersRef.current[key] = setTimeout(() => {
      delete copyTimersRef.current[key];
      reset();
    }, 2000);
  };

  const handleCopyId = () => {
    if (!order) return;
    navigator.clipboard.writeText(order.id);
    setCopiedId(true);
    scheduleCopyReset('id', () => setCopiedId(false));
  };

  const handleCopyBank = (bankNum: string) => {
    if (!bankNum || bankNum === '-') return;
    navigator.clipboard.writeText(bankNum);
    setCopiedBank(true);
    scheduleCopyReset('bank', () => setCopiedBank(false));
  };

  const handleCopyAmount = (amt: number) => {
    if (!amt) return;
    navigator.clipboard.writeText(String(amt));
    setCopiedAmount(true);
    scheduleCopyReset('amount', () => setCopiedAmount(false));
  };

  const handlePrintReceipt = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      scheduleCopyReset('link', () => setCopiedLink(false));
    } catch {
      // clipboard tidak tersedia di beberapa konteks
    }
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setProofFile(file);
    if (file) setProofFeedback(null);
  };

  const needsTermsConsent = Boolean(
    order &&
      !order.terms_accepted_at &&
      (order.status === 'pending_payment' ||
        order.status === 'expired' ||
        (order.status === 'waiting_verification' && !order.payment_proof_url))
  );

  const handleUploadProofFile = async () => {
    if (!proofFile) return;
    if (needsTermsConsent && !termsAccepted) {
      setProofFeedback({
        type: 'error',
        text: 'Error: Centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.',
      });
      return;
    }

    setUploadingProofFile(true);
    setProofFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', proofFile);
      formData.append('token', accessToken);
      if (termsAccepted) {
        formData.append('termsAccepted', 'true');
      }

      const res = await fetch(`/api/billing/orders/${orderId}/proof-upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal mengunggah bukti pembayaran');
      }
      setProofFile(null);
      setProofUrl(data.proofUrl || '');
      setProofFeedback({
        type: 'success',
        text: 'Bukti pembayaran berhasil diunggah! Admin sedang memverifikasi pesanan Anda.',
      });
      await fetchOrder();
    } catch (uploadError: unknown) {
      const message = uploadError instanceof Error ? uploadError.message : 'Gagal mengunggah bukti pembayaran';
      setProofFeedback({ type: 'error', text: `Error: ${message}` });
    } finally {
      setUploadingProofFile(false);
    }
  };

  // M1: sisa waktu.
  // Audit 2026-10-06 (MEDIUM): dulu KEDUA status menghitung ke `expires_at` (dibuat + 24 jam)
  // padahal aturan server untuk `waiting_verification` adalah auto-cancel 7 hari dihitung dari
  // `updated_at` (saat bukti diunggah) — akibatnya countdown menunjuk 0 jauh sebelum order
  // benar-benar dibatalkan (bisa nyangkut nol selama ±6 hari). Kini:
  // - pending_payment → `expires_at` (batas bayar 24 jam) — sama dengan sapuan server;
  // - waiting_verification → `updated_at + 7 hari` — sama dengan aturan auto-cancel di
  //   orderService (sweep `updated_at <= -7 days`).
  const autoCancelMs = 7 * 24 * 60 * 60 * 1000;
  const deadlineMs = order
    ? order.status === 'waiting_verification'
      ? (order.updated_at ? new Date(order.updated_at).getTime() : new Date(order.expires_at).getTime()) + autoCancelMs
      : new Date(order.expires_at).getTime()
    : 0;
  const expiresMs = order ? deadlineMs - now : 0;
  const formatCountdown = (ms: number) => {
    if (ms <= 0) return '0j 0m 0d';
    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    // Satuan: hr = hari, j = jam, m = menit, d = detik (dulu hari juga memakai "d",
    // jadi "7d 0j 0m 0d" terbaca hari-kembar dan tidak pernah menampilkan detik).
    return days > 0
      ? `${days}hr ${hours}j ${minutes}m ${seconds}d`
      : `${hours}j ${minutes}m ${seconds}d`;
  };
  const countdownUrgent = order?.status === 'pending_payment' && expiresMs < 60 * 60 * 1000; // < 1 jam

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofUrl.trim()) return;
    if (needsTermsConsent && !termsAccepted) {
      setProofFeedback({
        type: 'error',
        text: 'Error: Centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.',
      });
      return;
    }

    setSubmittingProof(true);
    setProofFeedback(null);

    try {
      const res = await fetch(`/api/billing/orders/${orderId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proofUrl: proofUrl.trim(),
          token: accessToken,
          ...(termsAccepted ? { termsAccepted: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal mengunggah bukti pembayaran');
      }

      setProofFeedback({
        type: 'success',
        text: 'Bukti pembayaran berhasil diunggah! Admin sedang memverifikasi pesanan Anda.',
      });
      await fetchOrder();
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : 'Gagal mengunggah bukti pembayaran';
      setProofFeedback({ type: 'error', text: `Error: ${message}` });
    } finally {
      setSubmittingProof(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400">
        <div className="flex items-center gap-3 text-xs font-semibold">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
          <span>Memuat status pesanan...</span>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md text-center shadow-2xl border border-slate-200">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-slate-900 mb-2">Pesanan Tidak Ditemukan</h2>
          <p className="text-xs text-slate-500 mb-6">{error || 'ID pesanan yang Anda masukkan tidak valid.'}</p>
          <a
            href="/checkout"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
          >
            Kembali Ke Form Checkout
          </a>
        </div>
      </div>
    );
  }

  const selectedAccount =
    dynamicQrisAccounts.find((a) => a.id === selectedAccountId) || dynamicQrisAccounts[0];

  const rawAdminWa = paymentInfo?.adminWhatsapp || process.env.NEXT_PUBLIC_ADMIN_WA || '';
  const selectedLabel = selectedAccount ? selectedAccount.label : 'QRIS';
  const formatRupiah = (num: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
  const amountLabel = formatRupiah(order.amount);
  const waUrl =
    buildWhatsAppLink(
      rawAdminWa,
      order.status === 'canceled'
        ? Number(order.refund_required) === 1
          ? `Halo Admin, pesanan saya dibatalkan. Saya ingin menanyakan pengembalian dana.\nOrder ID: ${order.id}\nNama: ${order.buyer_name}\nNominal: ${amountLabel}`
          : `Halo Admin, pesanan saya dibatalkan.\nOrder ID: ${order.id}\nNama: ${order.buyer_name}\nNominal: ${amountLabel}`
        : `Halo Admin, saya sudah memesan Portfolio OS.\nOrder ID: ${order.id}\nNama: ${order.buyer_name}\nNominal: ${amountLabel}\nSlug: ${order.desired_slug}\nMetode: ${selectedLabel}`
    ) || '';
  const lateWaUrl =
    buildWhatsAppLink(
      rawAdminWa,
      `Halo Admin, pesanan saya ${order.id} (Slug: ${order.desired_slug}) kedaluwarsa, namun saya sudah terlanjur melakukan transfer/scan QRIS. Mohon bantuan verifikasi manual.`
    ) || '';

  const verificationHours = paymentInfo?.verificationHours || '08:00 – 22:00 WIB (maks. 1x24 jam)';
  // Blok transfer bank hanya dirender kalau rekeningnya benar-benar diisi.
  // Dulu selalu tampil "Bank / - / -" saat payment_config kosong (audit 2026-11-12).
  const hasBankAccount = Boolean(
    paymentInfo?.bankName?.trim() && paymentInfo?.bankAccountNumber?.trim(),
  );
  const bankName = paymentInfo?.bankName || 'Bank';
  const bankAccountNumber = paymentInfo?.bankAccountNumber || '-';
  const bankAccountName = paymentInfo?.bankAccountName || '-';
  const paymentInstructions = paymentInfo?.paymentInstructions || 'Transfer tepat sesuai nominal tagihan.';
  const stage = receiptStage ?? resolveReceiptStage(order);
  const tone = resolveReceiptTone(stage);
  const accentBar = tone === 'emerald' ? 'bg-emerald-600' : tone === 'rose' ? 'bg-rose-500' : 'bg-amber-500';
  const totalAmountClass =
    tone === 'emerald'
      ? 'font-mono text-2xl font-bold tracking-tight text-emerald-700'
      : tone === 'rose'
        ? 'font-mono text-2xl font-bold tracking-tight text-slate-400 line-through decoration-rose-400'
        : 'font-mono text-2xl font-bold tracking-tight text-slate-900';

  // Fallback static accounts
  const staticAccounts = paymentInfo?.qrisAccounts?.filter((a) => a.isActive && a.imageUrl) || [];
  const primaryStaticImage = paymentInfo?.qrisImageUrl || staticAccounts[0]?.imageUrl || '';

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F1F5F9] text-slate-800 flex flex-col items-center justify-start px-4 py-10 sm:px-6 sm:py-14 lg:px-8 font-sans selection:bg-slate-900 selection:text-white print:bg-white print:p-0">
      
      {/* Top Utility Actions (Non-printable) */}
      <div className="w-full max-w-xl mb-5 flex items-center justify-between px-2 text-xs font-semibold text-slate-500 print:hidden">
        <div className="flex items-center gap-2">
          <Laptop className="w-4 h-4 text-slate-700" />
          <span>Portfolio OS — Payment Receipt</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-slate-600 hover:text-slate-950 border border-slate-300 transition text-xs shadow-sm"
            title="Salin tautan pesanan ini — simpan untuk cek status kapan saja"
            aria-label="Salin link pesanan"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5 text-slate-700" />}
            <span className="hidden sm:inline">{copiedLink ? 'Tautan Tersalin' : 'Salin Link Pesanan'}</span>
          </button>
          <button
            type="button"
            onClick={() => setReceiptAnimationRun((run) => run + 1)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-slate-600 hover:text-slate-950 border border-slate-300 transition text-xs shadow-sm"
            title="Putar Ulang Animasi Struk"
            aria-label="Ulangi animasi struk"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-700" />
            <span className="hidden sm:inline">Ulangi Animasi</span>
          </button>
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-slate-600 hover:text-slate-950 border border-slate-300 transition text-xs shadow-sm"
            title="Cetak Struk Pembayaran"
            aria-label="Cetak struk pembayaran"
          >
            <Printer className="w-3.5 h-3.5 text-slate-700" />
            <span>Cetak Struk</span>
          </button>
        </div>
      </div>

      <div className="relative w-full max-w-2xl print:max-w-none">
        {/* Printer head: the receipt starts behind its black slot. */}
        <motion.div
          key={`printer-${receiptAnimationRun}`}
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, 0, 1.5, -1, 1, 0], rotate: [0, 0, 0.08, -0.08, 0.05, 0] }
          }
          transition={
              prefersReducedMotion ? { duration: 0 } : { duration: 6.2, delay: 0.45, ease: 'easeInOut' }
          }
          className="pointer-events-none relative z-30 h-24 sm:h-28 rounded-[22px] border border-slate-400/90 bg-[linear-gradient(180deg,#f8fafc_0%,#a9afb6_38%,#eef0f2_68%,#8d949c_100%)] shadow-[0_15px_24px_rgba(51,65,85,0.28),inset_0_2px_2px_rgba(255,255,255,0.95),inset_0_-2px_3px_rgba(15,23,42,0.28)] print:hidden"
        >
          <div className="absolute inset-x-3 top-2 h-1/2 rounded-[16px] bg-[linear-gradient(180deg,rgba(255,255,255,0.75),rgba(255,255,255,0))]" />
          <motion.div
            className="absolute inset-x-[8%] bottom-1 z-40 h-3 translate-y-1/2 rounded-full bg-black shadow-[inset_0_3px_4px_rgba(0,0,0,0.95),0_2px_3px_rgba(15,23,42,0.35)]"
            animate={prefersReducedMotion ? undefined : { opacity: [0.72, 1, 0.78, 1, 0.72] }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 1.05, delay: 0.55, repeat: 5, ease: 'easeInOut' }
            }
          />
        </motion.div>

        <motion.div
          key={`${order.id}-${receiptAnimationRun}`}
          initial={prefersReducedMotion ? false : { height: 0, y: -8 }}
          animate={
            prefersReducedMotion
              ? { height: 'auto', y: 0, x: 0 }
              : { height: 'auto', y: 0, x: [0, -0.7, 0.7, -0.5, 0.5, 0] }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  height: { duration: 5.8, delay: 0.65, ease: [0.12, 0.72, 0.16, 1] },
                  y: { duration: 0.8, delay: 0.65, ease: 'easeOut' },
                  x: { duration: 5.8, delay: 0.65, ease: 'linear' },
                }
          }
          className="relative z-10 mx-auto -mt-5 w-[88%] max-w-xl overflow-hidden border-x border-slate-200/80 bg-white shadow-[0_24px_38px_rgba(51,65,85,0.24)] font-sans sm:w-[80%] print:mt-0 print:h-auto print:w-full print:max-w-none print:overflow-visible print:border-0 print:shadow-none"
        >
        <div className={`h-1.5 w-full ${accentBar}`} />
        {/* Receipt Header Bar */}
        <div className="px-5 pb-2 pt-7 text-slate-950 sm:px-8 sm:pt-8">
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
              Portfolio OS • Make it Better Studio
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">STRUK PEMBAYARAN</h1>
            <p className="mt-1 text-xs text-slate-500">{receiptHeaderSubtitle(stage)}</p>
          </div>
        </div>

        <div className="px-5 pt-4 sm:px-8">
          <ReceiptStageBar stage={stage} />
        </div>

        {/* Receipt Body */}
        <div className="space-y-5 px-5 pb-6 pt-4 sm:px-8">

          {/* Struk Metadata Section */}
          <div className="grid grid-cols-1 gap-3 border-t border-dashed border-slate-300 py-3.5 text-xs sm:grid-cols-2 sm:gap-4">
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">No. Struk / Order ID</span>
              <div className="flex items-center gap-1.5">
                <span className="whitespace-nowrap font-mono text-[12px] font-semibold tracking-tight text-slate-900">{order.id}</span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800"
                  title="Salin Order ID"
                  aria-label="Salin Order ID"
                >
                  {copiedId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>

            <div className="sm:text-right">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">Tanggal Order</span>
              <span className="font-mono text-[12px] font-medium text-slate-800">
                {order.created_at ? new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
              </span>
            </div>
          </div>

          {/* Customer & Target Details */}
          <div className="space-y-2 rounded-lg border border-slate-200/70 bg-slate-50/80 p-3.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className="shrink-0 text-slate-500">Pemesan</span>
              <span className="min-w-0 text-right font-medium text-slate-900 break-words">
                {order.buyer_name} <span className="font-normal text-slate-500">({order.buyer_email})</span>
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="shrink-0 text-slate-500">Alamat Website</span>
              {order.site_url ? (
                <a
                  href={order.site_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-right font-mono text-[11px] font-semibold text-slate-800 underline underline-offset-2"
                >
                  {order.site_url.replace(/^https?:\/\//, '')}
                </a>
              ) : (
                <span className="text-right font-mono text-[11px] text-slate-800">
                  {order.desired_slug}
                </span>
              )}
            </div>
          </div>

          {/* Compact bill summary */}
          <div className="space-y-2.5 border-t border-dashed border-slate-300 py-4 text-sm">
            {resolveReceiptStage(order).showPayTools && orderItems.length > 0 ? (
              <>
                {orderItems.map((item) => (
                  <div
                    key={item.template_id}
                    className="flex items-center justify-between gap-3 text-slate-700"
                  >
                    <span>
                      {item.template_name || item.template_id}
                      {item.discount_amount > 0 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-emerald-700">
                          (hemat {formatRupiah(item.discount_amount)})
                        </span>
                      )}
                    </span>
                    <span className="font-mono">{formatRupiah(item.final_price)}</span>
                  </div>
                ))}

                {Number(order.discount_total || 0) > 0 && (
                  <>
                    <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-200 pt-2 text-slate-500">
                      <span className="font-medium">Subtotal</span>
                      <span className="font-mono">
                        {formatRupiah(Number(order.subtotal || 0))}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3 text-emerald-700 font-semibold">
                      <span>
                        {order.coupon_code ? `Kupon ${order.coupon_code}` : 'Diskon bundel'}
                      </span>
                      <span className="font-mono">
                        −{formatRupiah(Number(order.discount_total || 0))}
                      </span>
                    </div>
                  </>
                )}

                {order.amount > Number(order.subtotal || 0) - Number(order.discount_total || 0) && (
                  <div className="mt-1 flex items-center justify-between gap-3 text-slate-500">
                    <span className="font-medium">Kode unik QRIS</span>
                    <span className="font-mono">
                      +{formatRupiah(
                        order.amount - (Number(order.subtotal || 0) - Number(order.discount_total || 0))
                      )}
                    </span>
                  </div>
                )}
              </>
            ) : resolveReceiptStage(order).showPayTools ? (
              <div className="flex items-center justify-between gap-3 text-slate-600">
                <span>Portfolio OS</span>
                <span className="font-mono">{formatRupiah(order.amount)}</span>
              </div>
            ) : null}
            <div className="mt-2 flex items-end justify-between gap-3 border-t border-slate-200 pt-3">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-900">Total Bayar</span>
                <span className="text-[11px] text-slate-500">{receiptTotalNote(stage)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={totalAmountClass}>{formatRupiah(order.amount)}</span>
                {tone !== 'rose' && (
                <button
                  type="button"
                  onClick={() => handleCopyAmount(order.amount)}
                  className="rounded-lg border border-slate-200/80 bg-slate-100 p-2 text-slate-700 transition-colors hover:bg-slate-200"
                  title="Salin Nominal Tagihan"
                  aria-label="Salin nominal tagihan"
                >
                  {copiedAmount ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                )}
              </div>
            </div>

            {order.status === 'pending_payment' && (
              <div className={`mt-2.5 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 ${
                countdownUrgent
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-amber-200/90 bg-amber-50 text-amber-800'
              }`}>
                <span className="flex items-center gap-2 text-xs font-medium">
                  <Clock className="h-4 w-4 shrink-0" />
                  Batas waktu bayar
                </span>
                <span className="font-mono text-xs font-bold tracking-wide tabular-nums">{formatCountdown(expiresMs)}</span>
              </div>
            )}

            {Number(order.is_test) === 1 && (
              <div className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-700">
                Order tes deteksi QRIS. Bayar nominal di struk ini, lalu batalkan dari panel. Order ini tidak bisa diaktifkan jadi situs.
              </div>
            )}

          </div>

          {stage.id === 'dicek' && (
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/80 p-5 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-white">
                <Clock className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-amber-950">{stage.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/80">{stage.detail}</p>
            </div>
          )}

          {/* Canceled Order Banner */}
          {order.status === 'canceled' && (
            <div className="space-y-3 rounded-xl border border-rose-200/90 bg-rose-50/70 p-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-rose-200 bg-rose-100 text-rose-700">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-rose-950">{stage.title}</h3>
              <p className="text-xs leading-relaxed text-rose-800/80">
                <strong>Alasan:</strong> {order.cancel_reason || 'Bukti pembayaran tidak sesuai atau mutasi tidak terdeteksi.'}
              </p>
              {Number(order.refund_required) === 1 && (
                <p className="text-xs font-medium text-rose-900">
                  Chat admin dengan Order ID dan nominal di struk ini jika perlu menanyakan dana.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-medium text-rose-800">Perlu bantuan soal pesanan ini?</span>
                {waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Chat Admin
                  </a>
                ) : (
                  <span className="text-[11px] font-medium text-rose-900">
                    Balas email struk pesanan untuk bantuan.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Expired Order Banner */}
          {order.status === 'expired' && (
            <div className="space-y-2.5 rounded-xl border border-rose-200/90 bg-rose-50/70 p-5">
              <div className="flex items-center justify-center gap-2.5 text-rose-700">
                <Clock className="h-4 w-4 shrink-0" />
                <h3 className="text-sm font-bold text-rose-950">Pesanan Kedaluwarsa</h3>
              </div>
              <p className="text-[11px] font-medium text-amber-900">
                Batas waktu pembayaran 24 jam telah lewat. Jika sudah terlanjur membayar, silakan unggah bukti di
                bagian "Bukti Pembayaran" di bawah untuk verifikasi manual. Jika belum membayar, buat pesanan baru
                untuk mendapatkan QRIS dan nominal pembayaran baru.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="/checkout"
                  className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-3.5 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-amber-700"
                >
                  Buat Pesanan Baru
                </a>
                {lateWaUrl ? (
                  <a
                    href={lateWaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-[11px] font-bold text-amber-900 shadow-xs transition hover:bg-amber-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    Bantuan WA (Terlanjur Bayar)
                  </a>
                ) : (
                  <span className="inline-flex items-center text-[11px] font-medium text-amber-900">
                    Balas email struk pesanan untuk bantuan.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Payment Section (QRIS & Bank Transfer Struk) — hidden when expired/activated/canceled */}
          {resolveReceiptStage(order).showPayTools && (
            <div className="relative rounded-xl border border-slate-200 bg-white p-5 text-center">
              
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="text-left">
                  <h3 className="text-xs font-bold tracking-wide text-slate-900">QRIS MIB</h3>
                  <p className="text-[11px] text-slate-500">{paymentInstructions}</p>
                </div>
                <span className="rounded border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-600">
                  Scan &amp; Pay
                </span>
              </div>

              {/* Multi-QRIS Account Tab Switcher */}
              {dynamicQrisAccounts.length > 1 && (
                <div className="flex flex-col items-stretch gap-2 rounded-xl border border-slate-200/80 bg-slate-50 p-1.5 sm:flex-row sm:items-center">
                  <span className="text-[11px] font-bold text-slate-500 px-2">Pilih Akun QRIS:</span>
                  <div className="flex flex-wrap gap-1">
                    {dynamicQrisAccounts.map((acc) => (
                      <button
                        type="button"
                        key={acc.id}
                        onClick={() => setSelectedAccountId(acc.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          selectedAccountId === acc.id || (!selectedAccountId && acc === dynamicQrisAccounts[0])
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                        }`}
                      >
                        {acc.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* QRIS & Bank Grid — kolom kedua hanya ada kalau rekening bank diisi */}
              <div className={`grid grid-cols-1 items-stretch gap-3 ${hasBankAccount ? 'sm:grid-cols-2' : ''}`}>
                
                {/* QRIS Container */}
                <div className="flex flex-col items-center justify-center p-1 text-center">
                  {selectedAccount?.qrisPayload ? (
                    <>
                      <div className="mb-3 inline-block rounded-xl border-2 border-slate-900 bg-white p-3">
                        <QRCodeSVG value={selectedAccount.qrisPayload} size={160} />
                      </div>
                      <span className="hidden">
                        ✓ {selectedAccount.label} (Nominal Auto)
                      </span>
                      <span className="mt-2.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                        {selectedAccount.label}
                      </span>
                    </>
                  ) : primaryStaticImage ? (
                    <>
                      <img
                        src={primaryStaticImage}
                        alt="Scan QRIS Statis"
                        className="mb-3 h-40 w-40 rounded-xl border-2 border-slate-900 bg-white p-2 object-contain"
                      />
                      <span className="mt-2.5 text-[10px] font-bold text-slate-500">Scan QRIS</span>
                    </>
                  ) : (
                    <div className="p-4 text-[11px] text-slate-500">QRIS belum dikonfigurasi</div>
                  )}
                </div>

                {/* Bank Transfer Container (hanya jika rekening bank diisi) */}
                {hasBankAccount && (
                <div className="flex flex-col justify-center space-y-2 rounded-xl bg-slate-900 p-3 font-mono text-xs text-white shadow-sm">
                  <div>
                    <div className="mb-2 flex items-center gap-2 border-b border-slate-800 pb-1.5">
                      <Landmark className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-extrabold text-white font-sans uppercase tracking-wider">Transfer Bank</span>
                    </div>

                    <div className="space-y-2 text-slate-300">
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] text-slate-400">Bank:</span>
                        <span className="font-extrabold text-white font-sans">{bankName}</span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-[11px] text-slate-400">No. Rek:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-amber-300 font-mono">{bankAccountNumber}</span>
                          {bankAccountNumber !== '-' && (
                            <button
                              type="button"
                              onClick={() => handleCopyBank(bankAccountNumber)}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                              title="Salin No Rekening"
                              aria-label="Salin nomor rekening"
                            >
                              {copiedBank ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-[11px] text-slate-400">Atas Nama:</span>
                        <span className="font-bold text-white font-sans text-right">{bankAccountName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-2 font-sans text-[10px] text-slate-400">
                    Nominal: <strong className="font-mono text-amber-300">{formatRupiah(order.amount)}</strong>
                  </div>
                </div>
                )}

              </div>

              {/* Operating Verification Notice */}
              <div className="flex items-center gap-2 rounded-lg border border-amber-200/90 bg-amber-50 p-2 text-[10px] text-amber-800">
                <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  <strong>Verifikasi:</strong> {verificationHours}
                </span>
              </div>
            </div>
          )}

          {/* Status setelah pembayaran terverifikasi. `activated` = uang masuk,
              BELUM tentu situs online; `site_url` baru diisi portal setelah deploy
              sukses (v1.3.85). Jangan pernah menampilkan alamat karangan. */}
          {order.status === 'activated' && order.site_url && (
            <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check className="h-6 w-6" />
              </div>
              <div className="mb-2 inline-block -rotate-3 rounded border-2 border-emerald-700/80 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-800">
                Terverifikasi • Lunas
              </div>
              <h3 className="text-sm font-bold text-emerald-950">Website siap</h3>
              <p className="mt-1 text-xs text-emerald-800/80">Buka alamat berikut dari perangkat mana pun:</p>
              <p className="text-[11px]">
                <a
                  href={order.site_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-mono font-bold text-emerald-800 underline underline-offset-2"
                >
                  {order.site_url}
                </a>
              </p>
              <p className="text-[11px]">
                <Link
                  href="/panduan"
                  className="font-bold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
                >
                  Baca Panduan Klien
                </Link>
              </p>
            </div>
          )}

          {/* Form Upload Bukti Bayar — hidden when activated or canceled (H3: expired tetap bisa upload) */}
          {order.status !== 'activated' && order.status !== 'canceled' && (
            order.status === 'waiting_verification' ? (
              <details className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <summary className="cursor-pointer text-xs font-bold text-slate-700">
                  Unggah bukti cadangan
                </summary>
                <div className="mt-3 space-y-2">
              {needsTermsConsent && (
                <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      if (e.target.checked) setProofFeedback(null);
                    }}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-blue-600 cursor-pointer"
                  />
                  <span>
                    Saya menyetujui{' '}
                    <a href="/syarat-ketentuan" target="_blank" rel="noreferrer noopener" className="font-semibold text-blue-700 underline underline-offset-2">
                      Syarat &amp; Ketentuan
                    </a>{' '}
                    dan{' '}
                    <a href="/kebijakan-privasi" target="_blank" rel="noreferrer noopener" className="font-semibold text-blue-700 underline underline-offset-2">
                      Kebijakan Privasi
                    </a>
                    .
                  </span>
                </label>
              )}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <div className="flex flex-1 items-center gap-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 px-3 py-2">
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleProofFileChange} className="hidden" id="proof-file-input-backup" />
                  <label htmlFor="proof-file-input-backup" className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800">
                    <UploadCloud className="h-3.5 w-3.5" /> Pilih File
                  </label>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-600">
                    {proofFile ? proofFile.name : 'JPG/PNG/WebP, maks 5MB'}
                  </span>
                  <button
                    type="button"
                    disabled={!proofFile || uploadingProofFile || (needsTermsConsent && !termsAccepted)}
                    onClick={() => void handleUploadProofFile()}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                  >
                    {uploadingProofFile ? 'Mengunggah...' : 'Unggah'}
                  </button>
                </div>
              </div>
              <form onSubmit={handleSubmitProof} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  placeholder="URL bukti transfer (mis. link gambar)"
                  value={proofUrl}
                  aria-label="URL bukti transfer cadangan"
                  onChange={(e) => setProofUrl(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingProof || (needsTermsConsent && !termsAccepted)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 disabled:opacity-50"
                >
                  {submittingProof ? 'Mengirim...' : 'Kirim'}
                </button>
              </form>
              {proofFeedback && (
                <p
                  role={proofFeedback.type === 'error' ? 'alert' : 'status'}
                  className={
                    proofFeedback.type === 'error'
                      ? 'rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] font-medium text-rose-700'
                      : 'rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[11px] font-medium text-emerald-700'
                  }
                >
                  {proofFeedback.text}
                </p>
              )}
                </div>
              </details>
            ) : (
            <div className="space-y-2 pt-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Konfirmasi Bukti Bayar</h3>

              {order.status === 'expired' && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[10px] text-amber-800">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>
                    <strong>Order Anda telah kedaluwarsa.</strong> Jika sudah terlanjur membayar, silakan upload
                    bukti sekarang — admin akan tetap membantu verifikasi manual.
                  </span>
                </div>
              )}

              {needsTermsConsent && (
                <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      if (e.target.checked) setProofFeedback(null);
                    }}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-blue-600 cursor-pointer"
                  />
                  <span>
                    Saya menyetujui{' '}
                    <a
                      href="/syarat-ketentuan"
                      target="_blank"
                      rel="noreferrer noopener"
                      className="font-semibold text-blue-700 underline underline-offset-2"
                    >
                      Syarat &amp; Ketentuan
                    </a>{' '}
                    dan{' '}
                    <a
                      href="/kebijakan-privasi"
                      target="_blank"
                      rel="noreferrer noopener"
                      className="font-semibold text-blue-700 underline underline-offset-2"
                    >
                      Kebijakan Privasi
                    </a>{' '}
                    Make it Better Studio.
                  </span>
                </label>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                {/* Upload file dari galeri/HP */}
                <div className="flex flex-1 items-center gap-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 px-3 py-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleProofFileChange}
                    className="hidden"
                    id="proof-file-input"
                  />
                  <label
                    htmlFor="proof-file-input"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                  >
                    <UploadCloud className="h-3.5 w-3.5" /> Pilih File
                  </label>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-600">
                    {proofFile ? proofFile.name : 'JPG/PNG/WebP, maks 5MB'}
                  </span>
                  <button
                    type="button"
                    disabled={!proofFile || uploadingProofFile || (needsTermsConsent && !termsAccepted)}
                    onClick={() => void handleUploadProofFile()}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-40"
                  >
                    {uploadingProofFile ? 'Mengunggah...' : 'Unggah'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[10px] font-medium text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                <span>atau tempel link bukti</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <form onSubmit={handleSubmitProof} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  placeholder="URL bukti transfer (mis. link gambar)"
                  value={proofUrl} aria-label="URL bukti transfer"
                  onChange={(e) => setProofUrl(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingProof || (needsTermsConsent && !termsAccepted)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-50"
                >
                  {submittingProof ? 'Mengirim...' : 'Kirim'}
                </button>
              </form>

              {proofFeedback && (
                <p
                  role={proofFeedback.type === 'error' ? 'alert' : 'status'}
                  className={
                    proofFeedback.type === 'error'
                      ? 'rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] font-medium text-rose-700'
                      : 'rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[11px] font-medium text-emerald-700'
                  }
                >
                  {proofFeedback.text}
                </p>
              )}

            </div>
            )
          )}

          {order.status !== 'canceled' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
              <span className="text-[11px] font-medium text-slate-500">Perlu bantuan?</span>
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Chat Admin
                </a>
              ) : (
                <span className="text-[11px] font-medium text-slate-600">
                  Balas email struk pesanan untuk bantuan.
                </span>
              )}
            </div>
          )}

          {/* Receipt Footer */}
          <div className="mt-2 space-y-2 border-t border-dashed border-slate-300 pt-5 text-center text-[10px] text-slate-400">
            <div className="mx-auto flex h-7 items-end justify-center gap-[2px] opacity-60" aria-hidden="true">
              <span className="h-full w-[2px] bg-slate-800" />
              <span className="h-full w-px bg-slate-800" />
              <span className="h-full w-[3px] bg-slate-800" />
              <span className="h-full w-px bg-slate-800" />
              <span className="h-full w-[2px] bg-slate-800" />
              <span className="h-full w-1 bg-slate-800" />
              <span className="h-full w-px bg-slate-800" />
              <span className="h-full w-[2px] bg-slate-800" />
              <span className="h-full w-px bg-slate-800" />
              <span className="h-full w-[3px] bg-slate-800" />
              <span className="h-full w-[2px] bg-slate-800" />
              <span className="h-full w-px bg-slate-800" />
              <span className="h-full w-1 bg-slate-800" />
              <span className="h-full w-[2px] bg-slate-800" />
              <span className="h-full w-px bg-slate-800" />
              <span className="h-full w-[3px] bg-slate-800" />
            </div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-slate-400">
              {order.id} • MIB-STUDIO
            </p>
            <p className="text-[10px] leading-relaxed">
              Simpan tautan halaman ini. Tanpa tautan itu status pesanan tidak bisa dibuka lagi.
            </p>
            <p className="pt-1 text-[10px] text-slate-500">
              <a href="/syarat-ketentuan" className="underline hover:text-slate-700">
                Syarat &amp; Ketentuan
              </a>{' '}
              ·{' '}
              <a href="/kebijakan-privasi" className="underline hover:text-slate-700">
                Kebijakan Privasi
              </a>
            </p>
          </div>

        </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 -bottom-3 h-3 bg-transparent"
            style={{
              backgroundImage:
                'linear-gradient(135deg, #ffffff 50%, transparent 50%), linear-gradient(225deg, #ffffff 50%, transparent 50%)',
              backgroundPosition: '0 0, 8px 0',
              backgroundSize: '16px 16px',
              backgroundRepeat: 'repeat-x',
            }}
          />
        </motion.div>
      </div>
    </div>
  );
}
