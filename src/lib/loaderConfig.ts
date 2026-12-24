import type { LoaderConfig, LoaderTemplateConfig } from '@/types/about';

/**
 * Mengambil konfigurasi loader efektif untuk sebuah template key.
 * - Jika `config.perTemplate[templateKey]` ada, pakai override tersebut.
 * - Jika tidak ada, fallback ke konfigurasi root (backward-compatible penuh).
 */
export function resolveLoaderConfigForTemplate(
  config: LoaderConfig | undefined | null,
  templateKey: string
): LoaderTemplateConfig | undefined {
  if (!config) return undefined;
  const override = config.perTemplate?.[templateKey];
  if (override) return override;
  // Khusus leafthrough (Majalah) & depth-scroll: tidak mewarisi root legacy secara
  // otomatis agar situs yang sudah ada tetap tampil tanpa loader sampai diaktifkan eksplisit.
  if (templateKey === 'leafthrough' || templateKey === 'depth-scroll') {
    return {
      enabled: false,
      style: config.style,
      imageProjectIds: config.imageProjectIds || [],
      durationMs: config.durationMs,
      accentColor: config.accentColor,
      backgroundColor: config.backgroundColor,
      showCounter: config.showCounter,
    };
  }
  return {
    enabled: config.enabled,
    style: config.style,
    imageProjectIds: config.imageProjectIds || [],
    durationMs: config.durationMs,
    accentColor: config.accentColor,
    backgroundColor: config.backgroundColor,
    showCounter: config.showCounter,
  };
}
