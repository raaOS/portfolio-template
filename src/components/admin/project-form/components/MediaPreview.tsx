// Preview cover/before/after di `ProjectMediaStage`.
// Dipindah apa adanya dari `ProjectMediaStage.tsx`.

import type { GalleryItem } from '@/types/projects';
import Media from '@/components/shared/Media';

export function MediaPreview({
  src,
  kind,
  alt,
}: {
  src: string;
  kind: GalleryItem['kind'];
  alt: string;
}) {
  if (!src) return null;

  if (kind === 'video') {
    return (
      <Media
        kind="video"
        src={src}
        alt={alt}
        width={900}
        height={1125}
        className="h-full w-full"
        autoplay={true}
        muted={true}
        loop={true}
        playsInline={true}
        controls={false}
        objectFit="cover"
      />
    );
  }

  if (src.startsWith('blob:')) {
    return <img src={src} alt={alt} className="h-full w-full object-cover" draggable={false} />;
  }

  return (
    <Media
      kind="image"
      src={src}
      alt={alt}
      width={900}
      height={1125}
      priority={true}
      className="h-full w-full"
      objectFit="cover"
    />
  );
}
