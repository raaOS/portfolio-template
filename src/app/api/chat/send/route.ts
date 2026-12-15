import { NextResponse } from 'next/server';
import { z } from 'zod';
import { chatStore } from '@/lib/chatStore';
import { aiChatService } from '@/lib/services/aiChatService';
import { checkDataRateLimit } from '@/lib/dataRateLimit';
import { getClientIP } from '@/lib/security/request';

export const dynamic = 'force-dynamic';

const CHAT_MAX_MESSAGES = 10;
const CHAT_WINDOW_MS = 60 * 1000;
const CHAT_BLOCK_MS = 5 * 60 * 1000;

const chatSendSchema = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, 'Invalid visitorId'),
  message: z.string().trim().min(1, 'Message required').max(2000, 'Message too long'),
});

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const parsed = chatSendSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid visitorId or message' }, { status: 400 });
    }
    const { message, visitorId } = parsed.data;

    // SECURITY FIX (audit 2026-09-29): key rate limit IP-only — identifier
    // lama `ip|userAgent` bisa di-reset pelaku dengan mengganti User-Agent.
    const rateCheck = await checkDataRateLimit(
      `chat:${getClientIP(request)}`,
      CHAT_MAX_MESSAGES,
      CHAT_WINDOW_MS,
      CHAT_BLOCK_MS
    );
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: 'Too many messages. Please wait before sending again.',
          retryAfter: rateCheck.retryAfter,
        },
        { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfter) } }
      );
    }

    const chatMsg = await chatStore.addVisitorMessage(visitorId, message);
    const session = await chatStore.getSession(visitorId);
    const aiEnabled = process.env.FEATURE_AI === 'true';
    const isAiMode = aiEnabled && session?.aiMode !== false;

    if (isAiMode) {
      try {
        await chatStore.setTypingStatus(visitorId, 10_000);
        const sessionWithMessages = await chatStore.getAllMessages(visitorId);
        const aiResponse = await aiChatService.generateResponse(sessionWithMessages);
        await chatStore.addAiReply(visitorId, aiResponse.text);
      } catch (aiErr) {
        console.error('[Web Chat AI Error]:', aiErr);
      }
    }

    return NextResponse.json({ success: true, message: chatMsg });
  } catch (error: unknown) {
    console.error('[Web Chat Send Error]:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
