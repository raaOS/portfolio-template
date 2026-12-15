// Metadata provider AI untuk halaman Pengaturan Asisten AI.
// Dipindah apa adanya dari `page.tsx`.

import { Bot, Globe, Server, Sparkles, Zap } from 'lucide-react';
import type { AiProviderType } from '@/lib/services/aiGatewayService';

export interface ProviderMeta {
  id: AiProviderType;
  name: string;
  badge: string;
  badgeColor: string;
  icon: typeof Sparkles;
  description: string;
  keyHelpUrl?: string;
  keyHelpLabel?: string;
  defaultModel: string;
  defaultBaseUrl?: string;
  suggestedModels: string[];
}

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Rekomendasi (Gratis)',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: Sparkles,
    description: 'Model resmi dari Google. Sangat cepat, cerdas, dan kuota gratisnya melimpah.',
    keyHelpUrl: 'https://aistudio.google.com/app/apikey',
    keyHelpLabel: 'Dapatkan Kunci di Google AI Studio',
    defaultModel: 'gemini-2.0-flash',
    suggestedModels: ['gemini-2.0-flash', 'gemini-flash-latest', 'gemini-1.5-flash'],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Akses Semua Model',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: Globe,
    description: 'Satu kunci untuk ratusan model AI: ChatGPT, Claude, Llama 3, DeepSeek, dll.',
    keyHelpUrl: 'https://openrouter.ai/keys',
    keyHelpLabel: 'Dapatkan Kunci di OpenRouter.ai',
    defaultModel: 'openai/gpt-4o-mini',
    suggestedModels: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'meta-llama/llama-3.3-70b-instruct'],
  },
  {
    id: 'groq',
    name: 'Groq Cloud',
    badge: 'Super Cepat',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: Zap,
    description: 'Inference berkecepatan ultra tinggi untuk Llama 3 dan model open-source.',
    keyHelpUrl: 'https://console.groq.com/keys',
    keyHelpLabel: 'Dapatkan Kunci di Groq Console',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  },
  {
    id: 'openai',
    name: 'OpenAI Official',
    badge: 'ChatGPT Asli',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: Bot,
    description: 'Layanan API resmi langsung dari OpenAI untuk GPT-4o dan model ChatGPT lainnya.',
    keyHelpUrl: 'https://platform.openai.com/api-keys',
    keyHelpLabel: 'Dapatkan Kunci di OpenAI Platform',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-3.5-turbo'],
  },
  {
    id: 'custom',
    name: 'Pihak Ketiga / 9router / Custom',
    badge: 'OpenAI-Compatible',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    icon: Server,
    description:
      'Gunakan provider reverse proxy seperti 9router, DeepSeek API, atau server AI lokal Anda sendiri.',
    keyHelpUrl: 'https://9router.com',
    keyHelpLabel: 'Pelajari 9router / Custom API',
    defaultModel: 'deepseek-chat',
    defaultBaseUrl: 'https://api.9router.com/v1',
    suggestedModels: ['deepseek-chat', 'gpt-4o-mini', 'claude-3-5-sonnet'],
  },
];
