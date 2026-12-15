import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { activateOrderMock, cancelOrderMock, reopenOrderMock, rateLimitMock } = vi.hoisted(() => ({
  activateOrderMock: vi.fn(),
  cancelOrderMock: vi.fn(),
  reopenOrderMock: vi.fn(),
  rateLimitMock: vi.fn(),
}));

vi.mock('@/lib/services/orderService', async () => {
  const actual = await vi.importActual<typeof import('@/lib/services/orderService')>(
    '@/lib/services/orderService'
  );
  return {
    activateOrder: activateOrderMock,
    cancelOrder: cancelOrderMock,
    reopenOrder: reopenOrderMock,
    escapeTelegramHtml: actual.escapeTelegramHtml,
  };
});
vi.mock('@/lib/security/request', () => ({ enforceRequestRateLimit: rateLimitMock }));

import { POST } from './route';

function makeWebhookRequest(callbackData: string, chatId = 99999) {
  return new NextRequest('http://localhost/api/telegram/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-telegram-bot-api-secret-token': 'secret-123',
    },
    body: JSON.stringify({
      callback_query: {
        id: 'cb-1',
        data: callbackData,
        message: {
          message_id: 42,
          text: 'Order ORD-1',
          chat: { id: chatId },
        },
      },
    }),
  });
}

describe('POST /api/telegram/webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
    vi.stubEnv('TELEGRAM_BOT_SECRET', 'secret-123');
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'bot-token');
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '99999');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('fail-closed (403) jika TELEGRAM_ADMIN_CHAT_ID kosong atau tidak diset (T-114)', async () => {
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '');

    const res = await POST(makeWebhookRequest('confirm_activate_ORD-1', 12345));

    expect(res.status).toBe(403);
    expect(activateOrderMock).not.toHaveBeenCalled();
  });

  it('menormalkan nomor WA lokal 08xx menjadi wa.me/62 saat cancel dan reopen (T-052)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    cancelOrderMock.mockResolvedValue({
      success: true,
      message: 'Dibatalkan',
      order: { id: 'ORD-1', buyer_whatsapp: '0812-3456-7890' },
    });

    const cancelRes = await POST(makeWebhookRequest('confirm_cancel_ORD-1'));
    expect(cancelRes.status).toBe(200);
    const editCancel = fetchMock.mock.calls.find(([url]) => String(url).includes('editMessageText'));
    expect(editCancel).toBeDefined();
    expect(String((editCancel?.[1] as RequestInit).body)).toContain('https://wa.me/6281234567890');

    fetchMock.mockClear();
    reopenOrderMock.mockResolvedValue({
      success: true,
      message: 'Dibuka ulang',
      order: { id: 'ORD-1', buyer_whatsapp: '0812 3456 789' },
    });

    const reopenRes = await POST(makeWebhookRequest('reopen_ORD-1'));
    expect(reopenRes.status).toBe(200);
    const editReopen = fetchMock.mock.calls.find(([url]) => String(url).includes('editMessageText'));
    expect(editReopen).toBeDefined();
    expect(String((editReopen?.[1] as RequestInit).body)).toContain('https://wa.me/628123456789');
  });
});
