import { preload } from 'react-dom';
import LandingPage from '@/components/landing/LandingPage';
import { sameOriginMediaUrl } from '@/components/landing/magazine/magazineConfig';
import { isStorefrontDeployment } from '@/lib/storefront';
import { SITE_ID } from '@/crud/shared/config';
import { queryD1 } from '@/lib/cloudflareD1';
import { getHeroPreviewPosters, getHeroPreviewVideos } from '@/lib/services/heroVideoService';
import { getHeroAppearance } from '@/lib/services/heroStyleService';
import { getBasePrice, getBundleTiers } from '@/lib/services/pricingConfigService';
import { loadHomepageData } from '@/lib/loaders';
import { loadAboutData } from '@/lib/about';
import { mapD1ToTemplateData } from '@/lib/templates/dataMapper';
import { filterProjectsForTemplate } from '@/lib/templates/projectVisibility';
import LayoutClient from '@/components/layout/LayoutClient';
import VersionGuard from '@/components/shared/VersionGuard';
import SmoothScroll from '@/components/layout/SmoothScroll';
import NavDirectionReset from '@/components/layout/NavDirectionReset';
import { LastUpdatedProvider } from '@/contexts/LastUpdatedContext';
import OSDesktopRenderer from '@/components/templates/os-desktop/OSDesktopRenderer';
import InfiniteCanvasRenderer from '@/components/templates/infinite-canvas/InfiniteCanvasRenderer';
import SpatialGalleryRenderer from '@/components/templates/spatial-gallery/SpatialGalleryRenderer';
import HomepageLoaderGate from '@/components/shared/HomepageLoaderGate';
import { resolveLoaderConfigForTemplate } from '@/lib/loaderConfig';
import { getPublishedMagazineSafe } from '@/lib/services/magazineLayoutService';
import { getPublishedCanvasSafe } from '@/lib/services/infiniteCanvasLayoutService';

export const revalidate = 60;

interface SiteRow {
  id: string;
  slug: string;
  name: string | null;
  active_template_key: string | null;
}

/**
 * Halaman utama `/` punya dua wajah, dipilah saat build per deployment:
 *
 * - Storefront (makeitbetter.my.id): halaman penjualan template.
 * - Website klien (`<slug>.<subdomain>.workers.dev` + custom domain): portofolio milik
 *   klien, dirender dari data D1 deployment ini sendiri (SITE_ID).
 *
 * Konsep lama `/<slug>` di domain owner sudah dihapus — tidak ada lagi
 * website klien yang "numpang" di domain storefront.
 */
export default async function Home() {
  if (isStorefrontDeployment()) {
    // Hero storefront = koridor majalah WebGL (MagazineShowcase). Popup detail
    // dihapus v1.3.48; tombol "Pesan Template" di navbar dihapus v1.3.83
    // (pintu masuk checkout tinggal tombol "Pesan" di overlay demo + CTA di
    // halaman Harga/Cara Pesan). Video preview lembaran hero (v1.3.49) +
    // poster otomatis (v1.3.57) dibaca dari D1 (panel admin "Video Hero",
    // owner-only); kegagalan apa pun jatuh ke `{}` di dalam service — hero
    // tetap tampil dengan gambar screenshot statis.
    // Gaya hero (v1.6.25, panel admin "Video Hero", owner-only): `stack` =
    // koridor majalah WebGL, `spiral` = Spiral Museum Ramp. Fallback aman
    // `stack` bila D1 kosong/gagal sehingga homepage tidak pernah kosong.
    const [heroVideos, heroPosters, basePrice, bundleTiers, heroAppearance] =
      await Promise.all([
        getHeroPreviewVideos(),
        getHeroPreviewPosters(),
        getBasePrice(),
        getBundleTiers(),
        getHeroAppearance(),
      ]);
    // v1.3.99 — preload poster hero di HTML awal. Tanpa ini atlas poster baru
    // diminta SETELAH bundel JS mount (~3 dtk), sehingga lembaran sempat
    // tampil hitam (lapisan video kosong) atau abu placeholder. `preload`
    // (React 19) menaruh <link rel="preload"> di <head>; URL dinormalkan
    // persis seperti yang dipakai atlas (same-origin + cache-buster) agar
    // browser memakai respons yang sama, bukan mengunduh dua kali.
    // Batasi maksimal 4 poster preload prioritas tinggi agar ketika katalog
    // berkembang menjadi 20+ template tidak membanjiri <head> & menghambat LCP.
    const MAX_PRELOADED_POSTERS = 4;
    let preloadedCount = 0;
    for (const poster of Object.values(heroPosters)) {
      if (!poster) continue;
      if (preloadedCount >= MAX_PRELOADED_POSTERS) break;
      const href = sameOriginMediaUrl(poster);
      preload(href, {
        as: 'image',
        fetchPriority: 'high',
        crossOrigin: /^https?:/i.test(href) ? 'anonymous' : undefined,
      });
      preloadedCount += 1;
    }
    return (
      <LandingPage
        heroVideos={heroVideos}
        heroPosters={heroPosters}
        heroStyle={heroAppearance.style}
        heroSpiral={heroAppearance.spiral}
        heroTunnel={heroAppearance.tunnel}
        basePrice={basePrice}
        bundleTiers={bundleTiers}
      />
    );
  }

  // --- Mode klien: render portofolio deployment ini ---
  // Dibungkus try/catch: query ini ikut di-prerender saat build, kegagalan
  // D1 sesaat tidak boleh menjatuhkan build deploy klien (fallback: template
  // os-desktop + data loader yang sudah punya fallback sendiri).
  let siteRows: SiteRow[] = [];
  try {
    siteRows = await queryD1<SiteRow>(
      'SELECT id, slug, name, active_template_key FROM sites WHERE id = ? LIMIT 1',
      [SITE_ID]
    );
  } catch (error) {
    console.error('[home] Gagal membaca row sites (fallback os-desktop):', error);
  }
  const siteRow = siteRows[0];
  const activeTemplateKey = siteRow?.active_template_key || 'os-desktop';

  const homepageData = await loadHomepageData(SITE_ID);
  const filteredProjects = filterProjectsForTemplate(homepageData.projects || [], activeTemplateKey);
  const templateData = mapD1ToTemplateData({
    site: {
      id: SITE_ID,
      slug: siteRow?.slug || SITE_ID,
      title: siteRow?.name || 'Portfolio',
      name: siteRow?.name || 'Portfolio',
      status: 'active',
      active_template_key: activeTemplateKey,
    },
    homepageData: {
      ...homepageData,
      projects: filteredProjects,
    },
  });

  const aboutData = await loadAboutData(SITE_ID);
  const loaderConfig = resolveLoaderConfigForTemplate(aboutData?.loaderConfig, activeTemplateKey);

  // LeafThrough = pengalaman majalah penuh: tanpa chrome OS/dock.
  // Tetap menghormati override loader per-template bila diaktifkan secara eksplisit.
  if (activeTemplateKey === 'depth-scroll') {
    const { default: DepthScrollRenderer } = await import(
      '@/components/templates/depth-scroll/DepthScrollRenderer'
    );
    const depthLoader = aboutData?.loaderConfig?.perTemplate?.['depth-scroll'];
    return (
      <>
        {depthLoader?.enabled && (
          <HomepageLoaderGate
            config={depthLoader}
            projects={templateData.projects}
            activeTemplateKey="depth-scroll"
          />
        )}
        <DepthScrollRenderer />
      </>
    );
  }

  if (activeTemplateKey === 'leafthrough') {
    const [{ default: LeafThroughRenderer }, magazineDoc] = await Promise.all([
      import('@/components/templates/leafthrough/LeafThroughRenderer'),
      getPublishedMagazineSafe(),
    ]);
    const leafLoader = aboutData?.loaderConfig?.perTemplate?.leafthrough;
    return (
      <>
        {leafLoader?.enabled && (
          <HomepageLoaderGate
            config={leafLoader}
            projects={templateData.projects}
            activeTemplateKey="leafthrough"
          />
        )}
        <LeafThroughRenderer data={templateData} doc={magazineDoc} />
      </>
    );
  }

  // Loader app aktif (gaya deck-reveal) = gate homepage memegang animasi boot
  // tunggal → intro HELLO bawaan template (spatial/canvas) disenyapkan supaya
  // pengunjung tidak melihat dua animasi boot berturut-turut. Gaya hello TIDAK
  // disenyapkan: di spatial/canvas gate diam dan intro bawaan yang memutar
  // (visual identik, plus penjagaan ready-scene 3D di spatial).
  const suppressIntro =
    loaderConfig?.enabled === true && loaderConfig.style === 'deck-reveal';

  // os-desktop: boot native StartScreen (HELLO hitam v1.3.37) disenyapkan
  // SELAMA LOADER AKTIF — gaya apa pun — karena gate memegang boot tunggal
  // di sini (hello → gate putar HelloIntro; deck-reveal → DeckReveal).
  // Tanpa ini pengunjung melihat HELLO dua kali (gate + boot native).
  // Loader mati → flag false → boot native berjalan seperti biasa.
  const suppressBoot = loaderConfig?.enabled === true;

  const publishedCanvas =
    activeTemplateKey === 'infinite-canvas' ? await getPublishedCanvasSafe(SITE_ID) : null;

  const renderer =
    activeTemplateKey === 'infinite-canvas' ? (
      <InfiniteCanvasRenderer
        data={templateData}
        doc={publishedCanvas}
        suppressIntro={suppressIntro}
      />
    ) : activeTemplateKey === 'spatial-gallery' ? (
      <SpatialGalleryRenderer data={templateData} suppressIntro={suppressIntro} />
    ) : (
      <OSDesktopRenderer data={templateData} suppressIntro={suppressBoot} />
    );

  // Wrapper chrome (dock, konfigurasi suara OS, dsb.) yang dulu dipasang di
  // layout route tenant — kini dipasang manual karena route `/` berada di
  // luar route group `(site)`.

  return (
    <LastUpdatedProvider>
      <SmoothScroll />
      <NavDirectionReset />
      {loaderConfig?.enabled && (
        <HomepageLoaderGate
          config={loaderConfig}
          projects={templateData.projects}
          activeTemplateKey={activeTemplateKey}
        />
      )}
      <LayoutClient modal={null} dockConfig={aboutData?.dockConfig}>
        {renderer}
      </LayoutClient>
      <VersionGuard />
    </LastUpdatedProvider>
  );
}
