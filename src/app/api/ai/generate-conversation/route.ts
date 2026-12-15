import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getGoogleAiApiKey,
  getResolvedAiConfigForRequest,
  guardAdminAiRequest,
} from '../_shared';
import {
  callUniversalAiCompletion,
  DEFAULT_BASE_URLS,
  isAllowedAiBaseUrl,
} from '@/lib/services/aiGatewayService';

// API Timeout: 30 seconds
const API_TIMEOUT = 30_000;

const generateConversationSchema = z.object({
  senderName: z.string().trim().min(1).max(120),
  notifMessage: z.string().trim().min(1).max(1000),
});

export async function POST(req: NextRequest) {
  const guardResponse = await guardAdminAiRequest(req, 'ai_conversation');
  if (guardResponse) return guardResponse;

  const aiConfig = await getResolvedAiConfigForRequest(req);
  const envApiKey = getGoogleAiApiKey();
  const effectiveApiKey = aiConfig?.enabled && aiConfig.apiKey ? aiConfig.apiKey : envApiKey;
  if (!effectiveApiKey) {
    return NextResponse.json({ error: 'API Key not configured' }, { status: 500 });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsedBody = generateConversationSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const missingRequired =
        typeof (rawBody as Record<string, unknown>).senderName !== 'string' ||
        !(rawBody as Record<string, unknown>).senderName ||
        typeof (rawBody as Record<string, unknown>).notifMessage !== 'string' ||
        !(rawBody as Record<string, unknown>).notifMessage;
      return NextResponse.json(
        {
          error: missingRequired
            ? 'Sender name and notification message are required'
            : 'Invalid request payload',
        },
        { status: 400 }
      );
    }

    const { senderName, notifMessage } = parsedBody.data;

    const prompt = `BERTINDAK SEBAGAI: Senior Creative Designer sebagai pemilik portfolio.
        
        TUGAS: Buatlah simulasi percakapan WhatsApp yang natural dan koheren antara pemilik portfolio (SAYA) dan "${senderName}" (DIA).
        
        KONTEKS AWAL:
        - "${senderName}" baru saja mengirimkan notifikasi WhatsApp kepada pemilik portfolio dengan pesan: "${notifMessage}".
        
        GAYA BAHASA:
        - Bahasa Indonesia Gaul/Natural WhatsApp (pakai singkatan wajar seperti 'yg', 'sdh', 'ok', 'sy', 'bisa', 'siap').
        - Pemilik portfolio (SAYA) harus merespons secara profesional tapi santai, menunjukkan keahlian di bidangnya (Desain Visual/Graphic Design).
        - Percakapan harus nyambung dengan isi pesan awal.
        - Jika pesan awal tentang tawaran kerja/proyek, bahas ke arah teknis atau rasa terima kasih.
        - Maksimal 4-6 balon chat tambahan (total alur yang pas).
        
        FORMAT OUTPUT: JSON array murni berisi objek ChatMessage.
        Setiap objek harus memiliki:
        - id: number (dimulai dari current + 1, buat saja urutan unik sederhana)
        - text: string (isi pesan)
        - isMe: boolean (true jika dari pemilik portfolio/SAYA, false jika dari ${senderName}/DIA)
        - time: string (HH:mm format, lanjutkan dari waktu sekarang/wajar)
        - status: "read"
        
        BUAT ALUR YANG MASUK AKAL:
        1. Respon dari pemilik portfolio (isMe: true)
        2. Balasan dari ${senderName} (isMe: false)
        3. Dst...
        
        Output JSON murni:
        [
          { "id": 1, "text": "...", "isMe": true, "time": "...", "status": "read" },
          ...
        ]`;

    let text: string | undefined;
    if (aiConfig && aiConfig.enabled && aiConfig.apiKey && aiConfig.provider !== 'gemini') {
      const completion = await callUniversalAiCompletion({
        configOverride: aiConfig,
        messages: [{ role: 'user', content: prompt }],
        jsonMode: true,
      });
      text = completion.content;
    } else {
      const baseUrl = (aiConfig?.baseUrl || DEFAULT_BASE_URLS.gemini).replace(/\/+$/, '');
      if (!isAllowedAiBaseUrl(baseUrl)) {
        return NextResponse.json({ error: 'Invalid AI base URL' }, { status: 400 });
      }
      const model = aiConfig?.model || 'gemini-flash-latest';
      const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;

      const requestBody = {
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          response_mime_type: 'application/json',
        },
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': effectiveApiKey },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(API_TIMEOUT),
      });

      if (!response.ok) {
        const txt = await response.text().catch(() => '');
        console.error('[AI Generate Conversation] Upstream error:', response.status, txt.slice(0, 300));
        throw new Error(`Google AI API Error (${response.status})`);
      }

      const data = await response.json();
      text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    }

    if (!text) {
      throw new Error('No response from AI');
    }

    const jsonText = text
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (parseError) {
      console.error('[AI Generate Conversation] JSON parse error:', parseError);
      return NextResponse.json({ error: 'Invalid JSON response from AI' }, { status: 500 });
    }

    return NextResponse.json(parsed);
  } catch (error: unknown) {
    if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
      return NextResponse.json(
        { error: 'AI request timed out. Please try again.' },
        { status: 504 }
      );
    }
    console.error('AI Generate Conversation Error:', error);
    const errorMsg = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
