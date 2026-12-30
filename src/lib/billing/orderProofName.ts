/** Nama file bukti bayar/refund yang rapi dan aman untuk R2. */

export type OrderProofKind = 'pembayaran' | 'refund';

const SAFE_ORDER_ID = /[^A-Za-z0-9_-]/g;

export function orderProofFileName(
  kind: OrderProofKind,
  orderId: string,
  extension: string,
  attempt = 1
): string {
  const safeId = orderId.replace(SAFE_ORDER_ID, '') || 'order';
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
  const suffix = attempt > 1 ? `_${attempt}` : '';
  return `${kind}_${safeId}${suffix}.${safeExt}`;
}

export function nextOrderProofKey(
  orderId: string,
  kind: OrderProofKind,
  extension: string,
  existingKeys: string[]
): string {
  const prefix = `orders/${orderId}/`;
  let attempt = 1;
  let fileName = orderProofFileName(kind, orderId, extension, attempt);
  while (existingKeys.includes(`${prefix}${fileName}`)) {
    attempt += 1;
    fileName = orderProofFileName(kind, orderId, extension, attempt);
  }
  return `${prefix}${fileName}`;
}

export function orderNeedsRefundHold(order: {
  status?: string | null;
  payment_proof_url?: string | null;
  qris_detected_at?: string | null;
}): boolean {
  return (
    order.status === 'waiting_verification' ||
    Boolean(order.payment_proof_url?.trim()) ||
    Boolean(order.qris_detected_at?.trim())
  );
}
