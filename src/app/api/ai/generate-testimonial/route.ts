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

/**
 * AI Integration for Testimonials
 * Generates realistic WhatsApp style testimonials.
 */
const generateTestimonialSchema = z.object({
  topic: z.string().trim().min(1).max(200).default('Desain Ads'),
  messageCount: z.coerce.number().int().min(1).max(15).default(3),
});

export async function POST(req: NextRequest) {
  const guardResponse = await guardAdminAiRequest(req, 'ai_testimonial');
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

    const parsedBody = generateTestimonialSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { topic, messageCount } = parsedBody.data;

    const prompt = `BERTINDAK SEBAGAI: Seorang klien yang sangat puas dengan hasil kerja seorang Creative Designer.
        
        TOPIK PROJECT: ${topic}
        JUMLAH PESAN: ${messageCount} (Satu rangkaian percakapan)
        
        GAYA BAHASA (WAJIB):
        - Gunakan Bahasa Indonesia yang NATURAL, santai, friendly, dan sopan.
        - HINDARI kata-kata robot/kaku.
        - HINDARI kata "gue" dan "lu". Gunakan "Mas", "Bro", "Saya", atau nama.
        - HINDARI bahasa yang hiperbola atau terlalu "halu". Pastikan testimoninya realistis.
        - Fokus pada kepuasan hasil desain (kecepatan, estetika, atau kecocokan brief).
        
        OUTPUT YANG DIBUTUHKAN (JSON):
        1. name: Nama klien yang variatif (Contoh: "Agus Setiawan", "Siska Marketing", "Deni - Brand X").
        2. notificationText: Satu kalimat singkat yang merangkum inti kepuasan (akan muncul di pop-up notifikasi).
        3. messages: Array objek chat dengan urutan waktu yang logis (selisih 1-5 menit).
           - text: Isi pesan chat.
           - isMe: boolean (true jika dari Designer/Owner, false jika dari Klien).
           - time: String format "HH:mm".
           
        CONTOH STRUKTUR PERCAKAPAN:
        Klien: "Halo mas, barusan kumasukin tim produksi. Hasil bannernya emang beda sih."
        Me: "Syukurlah mas kalau cocok. Ada yang perlu revisi lagi?"
        Klien: "Gak ada mas, udah aman semua. Makasih banyak ya!"

        Output JSON murni validation key:
        {
          "name": "...",
          "notificationText": "...",
          "messages": [
            { "text": "...", "isMe": false, "time": "09:00" },
            { "text": "...", "isMe": true, "time": "09:05" },
            { "text": "...", "isMe": false, "time": "09:10" }
          ]
        }`;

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
        console.error('[AI Generate Testimonial] Upstream error:', response.status, txt.slice(0, 300));
        throw new Error(`Google AI API Error (${response.status})`);
      }

      const data = await response.json();
      text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    }

    if (!text) {
      throw new Error('No response from AI');
    }

    // Clean markdown and parse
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
    console.error('AI Generate Testimonial Error:', error);
    const errorMsg = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
