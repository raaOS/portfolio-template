import { NextRequest, NextResponse } from 'next/server';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { SITE_ID } from '@/crud/shared/config';
import { resolveRequestSiteId, SiteContextError } from '@/lib/admin/siteRequestContext';
import { getSiteSetting } from '@/crud/shared/settings/site';
import {
  DEFAULT_BASE_URLS,
  siteAiConfigSchema,
  testAiConnection,
  type AiProviderType,
  type SiteAiConfig,
} from '@/lib/services/aiGatewayService';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!(await validateSiteMutationRequest(request, SITE_ID, { checkCsrf: true }))) {
      return NextResponse.json({ error: 'Unauthorized or invalid CSRF token' }, { status: 401 });
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Payload JSON tidak valid' }, { status: 400 });
    }

    const siteId = await resolveRequestSiteId(request, body);
    if (!(await validateSiteMutationRequest(request, siteId, { checkCsrf: true }))) {
      return NextResponse.json({ error: 'Unauthorized or invalid CSRF token' }, { status: 401 });
    }

    const provider =
      typeof body.provider === 'string' && body.provider in DEFAULT_BASE_URLS
        ? (body.provider as AiProviderType)
        : 'gemini';
    const rawBaseUrl = typeof body.baseUrl === 'string' ? body.baseUrl.trim() : '';
    const isDefaultOrEmptyBaseUrl =
      rawBaseUrl === '' || rawBaseUrl === DEFAULT_BASE_URLS[provider];

    // Jika apiKey masked atau kosong, coba ambil dari D1 eksisting atau server env
    // (env fallback hanya diizinkan bila baseUrl kosong/default agar API key server tidak terkirim ke endpoint kustom).
    let effectiveApiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (!effectiveApiKey || effectiveApiKey.includes('...')) {
      const existing = await getSiteSetting<SiteAiConfig>(siteId, 'ai_config');
      if (existing?.apiKey) {
        effectiveApiKey = existing.apiKey;
      } else if (process.env.AI_API_KEY && isDefaultOrEmptyBaseUrl) {
        effectiveApiKey = process.env.AI_API_KEY.trim();
      }
    }

    const payload = {
      enabled: true,
      provider,
      apiKey: effectiveApiKey,
      baseUrl: rawBaseUrl || undefined,
      model: typeof body.model === 'string' && body.model.trim() ? body.model.trim() : undefined,
    };

    const parsed = siteAiConfigSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Format parameter uji coba tidak valid',
          details: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const testResult = await testAiConnection(parsed.data);

    return NextResponse.json(testResult);
  } catch (error) {
    if (error instanceof SiteContextError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[API/Admin/AI/Test POST] Error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Uji coba koneksi gagal dijalankan.',
      },
      { status: 500 }
    );
  }
}
