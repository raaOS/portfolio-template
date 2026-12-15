import { NextRequest, NextResponse } from 'next/server';
import { chatStore } from '@/lib/chatStore';
import { checkDataRateLimit } from '@/lib/dataRateLimit';
import { getClientIP } from '@/lib/security/request';

export const dynamic = 'force-dynamic';

const VISITOR_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const visitorId = searchParams.get('visitorId');

    if (!visitorId || !VISITOR_ID_REGEX.test(visitorId)) {
      return NextResponse.json({ error: 'Invalid or missing visitorId' }, { status: 400 });
    }

    // Rate limit per IP: 40 requests per minute, block for 1 minute
    // Prevents attacker rotating visitorId to bypass rate limits.
    const rateLimit = await checkDataRateLimit(
      `chat_sync_ip_${getClientIP(request)}`,
      40,
      60000,
      60000
    );
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    // Fetch all messages and typing status
    const [messages, isAdminTyping] = await Promise.all([
      chatStore.getAllMessages(visitorId),
      chatStore.getTypingStatus(visitorId),
    ]);

    return NextResponse.json({ success: true, messages, isAdminTyping });
  } catch (error: unknown) {
    console.error('[Web Chat Sync Error]:', error);
    // Log full error server-side only - do not expose to client
    return NextResponse.json(
      {
        error: 'Failed to sync messages',
      },
      { status: 500 }
    );
  }
}
