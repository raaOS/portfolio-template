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

const API_TIMEOUT = 30_000;

const generateNotifSchema = z.object({
  senderName: z.string().trim().min(1).max(120),
});

export async function POST(req: NextRequest) {
  const guardResponse = await guardAdminAiRequest(req, 'ai_notif');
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

    const parsedBody = generateNotifSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const isMissing =
        typeof (rawBody as Record<string, unknown>).senderName !== 'string' ||
        !(rawBody as Record<string, unknown>).senderName;
      return NextResponse.json(
        { error: isMissing ? 'Sender name is required' : 'Invalid request payload' },
        { status: 400 }
      );
    }

    const { senderName } = parsedBody.data;

    const prompt = `BERTINDAK SEBAGAI: WhatsApp Notification Generator.
        
        TUGAS: Buatlah 1 (Satu) baris pesan notifikasi WhatsApp yang kreatif dan masuk akal dari pengirim bernama "${senderName}" untuk pemilik portfolio.
        
        GAYA BAHASA:
        - Bahasa Indonesia Natural (WA).
        - Singkat, padat, menarik (Maks 10 kata).
        - Bisa berupa ajakan meeting, testimoni, tanya kabar, atau tawaran kerja.
        
        CONTOH:
        - Jika "Rini HRD": "Halo, ada waktu untuk interview besok?"
        - Jika "BCA": "Transfer masuk Rp 5.000.000 dari Client X."
        - Jika "Gojek": "Pesanan sate ayam kamu sudah sampai depan pagar!"
        
        Output JSON murni:
        { "message": "..." }`;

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
        console.error('[AI Generate Notif] Upstream error:', response.status, txt.slice(0, 300));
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
    const parsed = JSON.parse(jsonText);

    return NextResponse.json(parsed);
  } catch (error: unknown) {
    if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
      return NextResponse.json(
        { error: 'AI request timed out. Please try again.' },
        { status: 504 }
      );
    }
    console.error('AI Generate Notif Message Error:', error);
    const errorMsg = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
