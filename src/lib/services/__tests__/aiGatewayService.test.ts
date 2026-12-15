import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getResolvedAiConfig,
  saveSiteAiConfig,
  resetSiteAiConfig,
  maskApiKey,
  callUniversalAiCompletion,
  testAiConnection,
  siteAiConfigSchema,
  type SiteAiConfig,
} from '../aiGatewayService';

// Mock getSiteSetting, setSiteSetting, deleteSiteSetting
const { getSiteSettingMock, setSiteSettingMock, deleteSiteSettingMock } = vi.hoisted(() => ({
  getSiteSettingMock: vi.fn(),
  setSiteSettingMock: vi.fn(),
  deleteSiteSettingMock: vi.fn(),
}));

vi.mock('@/crud/shared/settings/site', () => ({
  getSiteSetting: getSiteSettingMock,
  setSiteSetting: setSiteSettingMock,
  deleteSiteSetting: deleteSiteSettingMock,
}));

describe('aiGatewayService', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  describe('maskApiKey', () => {
    it('masks api keys properly', () => {
      expect(maskApiKey('AIzaSyD1234567890abcdef')).toBe('AIza...cdef');
      expect(maskApiKey('short')).toBe('********');
      expect(maskApiKey('')).toBe('');
    });
  });

  describe('getResolvedAiConfig', () => {
    it('returns custom config from D1 if available and enabled', async () => {
      const customConfig: SiteAiConfig = {
        enabled: true,
        provider: 'custom',
        apiKey: '9router-key-12345',
        baseUrl: 'https://api.9router.com/v1',
        model: 'deepseek-chat',
      };
      getSiteSettingMock.mockResolvedValue(customConfig);

      const config = await getResolvedAiConfig('site-123');
      expect(config).not.toBeNull();
      expect(config?.provider).toBe('custom');
      expect(config?.apiKey).toBe('9router-key-12345');
      expect(config?.baseUrl).toBe('https://api.9router.com/v1');
      expect(config?.model).toBe('deepseek-chat');
    });

    it('falls back to environment variables when D1 has no custom config', async () => {
      getSiteSettingMock.mockResolvedValue(null);
      vi.stubEnv('AI_PROVIDER', 'openrouter');
      vi.stubEnv('AI_API_KEY', 'sk-or-test-key');

      const config = await getResolvedAiConfig('site-123');
      expect(config).not.toBeNull();
      expect(config?.provider).toBe('openrouter');
      expect(config?.apiKey).toBe('sk-or-test-key');
    });

    it('returns null if neither D1 nor env has an API key', async () => {
      getSiteSettingMock.mockResolvedValue(null);
      vi.stubEnv('AI_API_KEY', '');

      const config = await getResolvedAiConfig('site-123');
      expect(config).toBeNull();
    });
  });

  describe('saveSiteAiConfig and resetSiteAiConfig', () => {
    it('saves config to D1 via setSiteSetting', async () => {
      const newConfig: SiteAiConfig = {
        enabled: true,
        provider: 'openai',
        apiKey: 'sk-proj-test',
      };
      await saveSiteAiConfig('site-1', newConfig);
      expect(setSiteSettingMock).toHaveBeenCalledWith('site-1', 'ai_config', newConfig);
    });

    it('deletes config from D1 via deleteSiteSetting', async () => {
      await resetSiteAiConfig('site-1');
      expect(deleteSiteSettingMock).toHaveBeenCalledWith('site-1', 'ai_config');
    });
  });

  describe('callUniversalAiCompletion', () => {
    it('calls Google Gemini endpoint when provider is gemini', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Halo dari Gemini' }] } }],
        }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const result = await callUniversalAiCompletion({
        configOverride: {
          enabled: true,
          provider: 'gemini',
          apiKey: 'gemini-key',
          model: 'gemini-2.0-flash',
        },
        messages: [{ role: 'user', content: 'Halo' }],
      });

      expect(result.content).toBe('Halo dari Gemini');
      expect(result.provider).toBe('gemini');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('generativelanguage.googleapis.com'),
        expect.objectContaining({
          headers: expect.objectContaining({ 'x-goog-api-key': 'gemini-key' }),
        })
      );
    });

    it('honors custom baseUrl and encodes model name for gemini provider', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'OK' }] } }],
        }),
      });
      vi.stubGlobal('fetch', mockFetch);

      await callUniversalAiCompletion({
        configOverride: {
          enabled: true,
          provider: 'gemini',
          apiKey: 'gemini-key',
          baseUrl: 'https://gemini-proxy.example.com/v1beta/',
          model: 'gemini-2.0-flash/exp?x=1',
        },
        messages: [{ role: 'user', content: 'Hi' }],
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://gemini-proxy.example.com/v1beta/models/gemini-2.0-flash%2Fexp%3Fx%3D1:generateContent',
        expect.anything()
      );
    });

    it('calls OpenAI-compatible endpoint (9router / Custom) with bearer auth and model', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Respon dari 9router' } }],
        }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const result = await callUniversalAiCompletion({
        configOverride: {
          enabled: true,
          provider: 'custom',
          apiKey: '9router-secret-token',
          baseUrl: 'https://api.9router.com/v1',
          model: 'deepseek-chat',
        },
        messages: [{ role: 'user', content: 'Tuliskan bio' }],
      });

      expect(result.content).toBe('Respon dari 9router');
      expect(result.provider).toBe('custom');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.9router.com/v1/chat/completions',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer 9router-secret-token',
          }),
          body: expect.stringContaining('"model":"deepseek-chat"'),
        })
      );
    });
  });

  describe('testAiConnection', () => {
    it('returns success when ping completes successfully', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'OK' } }],
        }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const res = await testAiConnection({
        enabled: true,
        provider: 'openrouter',
        apiKey: 'sk-or-valid',
        model: 'openai/gpt-4o-mini',
      });

      expect(res.success).toBe(true);
      expect(res.message).toContain('Koneksi berhasil');
      expect(res.latencyMs).toBeTypeOf('number');
    });

    it('returns sanitized error when API call fails without leaking upstream body', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'SECRET_INTERNAL_TRACE_XYZ',
      });
      vi.stubGlobal('fetch', mockFetch);

      const res = await testAiConnection({
        enabled: true,
        provider: 'openai',
        apiKey: 'sk-invalid',
      });

      expect(res.success).toBe(false);
      expect(res.message).toContain('401');
      expect(res.message).not.toContain('SECRET_INTERNAL_TRACE_XYZ');
    });
  });

  describe('siteAiConfigSchema SSRF / HTTPS validation', () => {
    it.each([
      'http://api.openai.com/v1',
      'https://localhost:8080/v1',
      'https://mybox.local/v1',
      'https://metadata.internal/v1',
      'https://127.0.0.1/v1',
      'https://10.0.0.5/v1',
      'https://192.168.1.10/v1',
      'https://172.16.0.1/v1',
      'https://172.31.255.1/v1',
      'https://169.254.169.254/latest/meta-data',
      'https://0.0.0.0/v1',
      'https://[::1]/v1',
      'https://[::]/v1',
      'https://[::ffff:127.0.0.1]/v1',
      'https://[::ffff:169.254.169.254]/v1',
      'https://[fe80::1]/v1',
      'https://[fc00::1]/v1',
      'https://100.64.0.1/v1',
      'https://100.127.255.254/v1',
      'https://0x7f000001/v1',
      'https://2130706433/v1',
      'https://foo.localhost/v1',
      'https://user:pass@api.openai.com/v1',
    ])('rejects disallowed baseUrl %s', (badUrl) => {
      const parsed = siteAiConfigSchema.safeParse({
        enabled: true,
        provider: 'custom',
        apiKey: 'sk-test',
        baseUrl: badUrl,
      });
      expect(parsed.success).toBe(false);
    });

    it.each(['', 'https://api.openai.com/v1', 'https://api.9router.com/v1'])(
      'accepts valid baseUrl %s',
      (goodUrl) => {
        const parsed = siteAiConfigSchema.safeParse({
          enabled: true,
          provider: 'custom',
          apiKey: 'sk-test',
          baseUrl: goodUrl || undefined,
        });
        expect(parsed.success).toBe(true);
      }
    );
  });
});
