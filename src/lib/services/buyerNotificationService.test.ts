import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  notifyBuyer,
  sendResendEmail,
  type BuyerNotificationOrder,
} from './buyerNotificationService';

const ENV_KEYS = [
  'NOTIFICATION_PROVIDER',
  'NOTIFICATION_API_KEY',
  'NOTIFICATION_DEFAULT_FROM',
] as const;

const savedEnv: Record<string, string | undefined> = {};

const ORDER: BuyerNotificationOrder = {
  id: 'ORD-123',
  buyer_name: 'Nanda <b>',
  buyer_email: 'nanda@test.com',
  desired_slug: 'nanda-design',
  amount: 199247,
  is_test: 0,
};

function configureResend(): void {
  process.env.NOTIFICATION_PROVIDER = 'resend';
  process.env.NOTIFICATION_API_KEY = 're_test_key';
  process.env.NOTIFICATION_DEFAULT_FROM = 'halo@example.com';
}

describe('buyerNotificationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete (process.env as Record<string, string | undefined>)[key];
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of ENV_KEYS) {
      const value = savedEnv[key];
      if (value === undefined) {
        delete (process.env as Record<string, string | undefined>)[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('melewati email tanpa fetch bila Resend belum dikonfigurasi', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await notifyBuyer('reopened', ORDER);

    expect(result.email.sent).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mengirim email deteksi QRIS dan meng-escape nama di HTML', async () => {
    configureResend();
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await notifyBuyer('waiting_verification', ORDER, { qrisDetected: true });

    expect(result.email.sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    const payload = JSON.parse(String(init.body));
    expect(payload.to).toBe('nanda@test.com');
    expect(payload.subject).toContain('Pembayaran Sedang Dicek');
    expect(payload.text).toContain('Jangan bayar ulang');
    expect(payload.html).toContain('Nanda &lt;b&gt;');
    expect(payload.html).not.toContain('Nanda <b>');
  });

  it('tidak mengirim apa pun untuk order tes (is_test=1)', async () => {
    configureResend();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await notifyBuyer('waiting_verification', { ...ORDER, is_test: 1 });

    expect(result.email.sent).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mengirim email untuk batal manual tanpa refund, reopen, dan refund', async () => {
    configureResend();
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    for (const event of ['canceled', 'reopened', 'refunded'] as const) {
      fetchMock.mockClear();
      const result = await notifyBuyer(event, ORDER);
      expect(result.email.sent).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails');
    }
  });

  it('batal dengan refundPending tidak memakai email baru (email lama yang kirim)', async () => {
    configureResend();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await notifyBuyer('canceled', ORDER, { refundPending: true });

    expect(result.email.sent).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tidak melempar saat provider email gagal', async () => {
    configureResend();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const result = await notifyBuyer('reopened', ORDER, { needsNewProof: true });

    expect(result.email.sent).toBe(false);
    expect(result.email.reason).toContain('network down');
  });

  it('sendResendEmail menganggap HTTP non-OK sebagai gagal tanpa melempar', async () => {
    configureResend();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })));

    const result = await sendResendEmail({
      to: 'nanda@test.com',
      subject: 'Tes',
      text: 'Tes',
      html: '<p>Tes</p>',
      replyTo: 'support@example.com',
    });

    expect(result.sent).toBe(false);
    expect(result.reason).toContain('500');
  });
});
