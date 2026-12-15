'use client';

import { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import { AdminHeader } from '../../components/components/AdminHeader';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import AdminLoading from '@/components/admin/AdminLoading';
import type { AiProviderType } from '@/lib/services/aiGatewayService';
import { PROVIDERS } from './aiProviderMeta';
import { AiProviderPicker } from './AiProviderPicker';
import { AiCustomBaseUrlField } from './AiCustomBaseUrlField';
import { AiStatusBanner } from './AiStatusBanner';
import { AiFeedbackAlert, AiTestResultAlert } from './AiAlerts';
import { AiSettingsActions } from './AiSettingsActions';
import { AiApiKeyField } from './AiApiKeyField';
import { AiModelField } from './AiModelField';

function AiSettingsContent() {
  const { csrfToken } = useAdminAuth();

  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [provider, setProvider] = useState<AiProviderType>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');

  const [isCustom, setIsCustom] = useState(false);
  const [hasServerFallback, setHasServerFallback] = useState(false);

  // Status aksi
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    latencyMs?: number;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let ignore = false;

    async function initSettings() {
      try {
        const res = await fetch('/api/admin/ai/settings');
        if (!res.ok) return;
        const data = await res.json();
        if (ignore) return;

        if (data.config) {
          setEnabled(data.config.enabled ?? true);
          setProvider((data.config.provider as AiProviderType) || 'gemini');
          setApiKey(data.config.apiKeyMasked || '');
          setBaseUrl(data.config.baseUrl || '');
          setModel(data.config.model || '');
        }

        setIsCustom(!!data.isCustom);
        setHasServerFallback(!!data.hasServerFallback);
      } catch (err) {
        console.error(err);
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    void initSettings();
    return () => {
      ignore = true;
    };
  }, []);

  // Ganti provider & sesuaikan model default jika model kosong
  const handleSelectProvider = (newProvider: AiProviderType) => {
    setProvider(newProvider);
    const meta = PROVIDERS.find((p) => p.id === newProvider);
    if (meta) {
      setModel(meta.defaultModel);
      if (meta.defaultBaseUrl) {
        setBaseUrl(meta.defaultBaseUrl);
      } else if (newProvider !== 'custom') {
        setBaseUrl('');
      }
    }
    setTestResult(null);
  };

  // Tes Koneksi
  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/ai/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          provider,
          apiKey,
          baseUrl: baseUrl || undefined,
          model: model || undefined,
        }),
      });

      const result = await res.json();
      setTestResult(result);
    } catch (err) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Gagal menghubungi endpoint tes.',
      });
    } finally {
      setTesting(false);
    }
  };

  // Simpan Pengaturan
  const handleSave = async () => {
    setSaving(true);
    setFeedbackMessage(null);
    try {
      const res = await fetch('/api/admin/ai/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          enabled,
          provider,
          apiKey,
          baseUrl: baseUrl || undefined,
          model: model || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan');
      }

      setFeedbackMessage({ type: 'success', text: data.message || 'Pengaturan berhasil disimpan!' });
      setIsCustom(true);
      if (data.config?.apiKeyMasked) {
        setApiKey(data.config.apiKeyMasked);
      }
    } catch (err) {
      setFeedbackMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.',
      });
    } finally {
      setSaving(false);
    }
  };

  // Reset ke Server Default
  const handleReset = async () => {
    if (!confirm('Apakah Anda yakin ingin mengembalikan pengaturan AI ke konfigurasi default server?')) {
      return;
    }

    setSaving(true);
    setFeedbackMessage(null);
    try {
      const res = await fetch('/api/admin/ai/settings', {
        method: 'DELETE',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      });

      if (!res.ok) throw new Error('Gagal mereset pengaturan');
      const fetchRes = await fetch('/api/admin/ai/settings');
      if (fetchRes.ok) {
        const data = await fetchRes.json();
        if (data.config) {
          setEnabled(data.config.enabled ?? true);
          setProvider((data.config.provider as AiProviderType) || 'gemini');
          setApiKey(data.config.apiKeyMasked || '');
          setBaseUrl(data.config.baseUrl || '');
          setModel(data.config.model || '');
        }
        setIsCustom(!!data.isCustom);
        setHasServerFallback(!!data.hasServerFallback);
      }
      setFeedbackMessage({ type: 'success', text: 'Pengaturan berhasil dikembalikan ke default server.' });
      setTestResult(null);
    } catch (err) {
      setFeedbackMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mereset pengaturan.',
      });
    } finally {
      setSaving(false);
    }
  };

  const currentMeta = PROVIDERS.find((p) => p.id === provider) || PROVIDERS[0];

  if (loading) {
    return (
      <div className="flex-1 space-y-6 p-6">
        <AdminLoading size="default" />
      </div>
    );
  }

  return (
    <>
      <AdminHeader
        title="Pengaturan Asisten AI"
        titleIcon={<Sparkles className="h-5 w-5" aria-hidden />}
        titleAccent="bg-violet-50 text-violet-700"
      />

      <div className="flex-1 space-y-6 p-6 max-w-4xl mx-auto w-full">
        {/* Banner Penjelasan */}
        <AiStatusBanner isCustom={isCustom} hasServerFallback={hasServerFallback} />

        {/* Feedback Notifikasi */}
        {feedbackMessage && (
          <AiFeedbackAlert type={feedbackMessage.type} text={feedbackMessage.text} />
        )}

        {/* Form Pengaturan */}
        <div className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          {/* Status Switch */}
          <div className="flex items-center justify-between border-b border-gray-100 pb-5">
            <div>
              <label htmlFor="toggle-ai-active" className="font-semibold text-gray-900">Aktifkan Asisten AI</label>
              <p className="text-xs text-gray-500">Matikan jika Anda tidak ingin tombol bantuan AI muncul di admin.</p>
            </div>
            <button
              id="toggle-ai-active"
              type="button"
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                enabled ? 'bg-violet-600' : 'bg-gray-200'
              }`}
              role="switch"
              aria-checked={enabled}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {enabled && (
            <div className="space-y-6">
              {/* Pilihan Provider */}
              <AiProviderPicker provider={provider} onSelectProvider={handleSelectProvider} />

              {/* Base URL (Khusus untuk Custom / 9router) */}
              {provider === 'custom' && (
                <AiCustomBaseUrlField
                  baseUrl={baseUrl}
                  onBaseUrlChange={setBaseUrl}
                  onQuickFill={(nextBaseUrl, nextModel) => {
                    setBaseUrl(nextBaseUrl);
                    setModel(nextModel);
                  }}
                />
              )}

              {/* API Key */}
              <AiApiKeyField
                meta={currentMeta}
                apiKey={apiKey}
                showApiKey={showApiKey}
                onApiKeyChange={setApiKey}
                onToggleShowApiKey={() => setShowApiKey(!showApiKey)}
              />

              {/* Model AI */}
              <AiModelField meta={currentMeta} model={model} onModelChange={setModel} />

              {/* Hasil Tes Koneksi */}
              {testResult && (
                <AiTestResultAlert success={testResult.success} message={testResult.message} />
              )}

              {/* Tombol Aksi Bawah */}
              <AiSettingsActions
                testing={testing}
                saving={saving}
                showReset={isCustom}
                onTestConnection={handleTestConnection}
                onReset={handleReset}
                onSave={handleSave}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function AiSettingsPage() {
  return (
    <AdminAuthGuard>
      <AiSettingsContent />
    </AdminAuthGuard>
  );
}
