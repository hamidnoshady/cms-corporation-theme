import Image from 'next/image';
import type { Media } from '@/lib/cms/types';
import { mediaVariant, type MediaSizeKey } from '@/lib/cms/urls';
import { cn } from '@/lib/utils';

const ASPECT_CLASSES: Record<string, string> = {
  '16/9': 'aspect-video object-cover',
  '3/2': 'aspect-[3/2] object-cover',
  '4/3': 'aspect-[4/3] object-cover',
  '1/1': 'aspect-square object-cover',
  '4/5': 'aspect-[4/5] object-cover',
  '3/4': 'aspect-[3/4] object-cover',
};

export function MediaFigure({
  media,
  priority = false,
  aspect,
  preferredSize,
  className = '',
}: {
  media?: Media | string | null;
  priority?: boolean;
  aspect?: string;
  preferredSize?: MediaSizeKey;
  className?: string;
}) {
  const resolved = mediaVariant(media, preferredSize);
  if (!resolved || !media || typeof media === 'string') return null;

  const aspectClass = aspect && ASPECT_CLASSES[aspect] ? ASPECT_CLASSES[aspect] : 'object-contain';

  return (
    <Image
      src={resolved.src}
      alt={media.alt ?? ''}
      width={resolved.width}
      height={resolved.height}
      sizes="(max-width: 640px) 100vw, (max-width: 1200px) 90vw, 1104px"
      priority={priority}
      loading={priority ? 'eager' : undefined}
      unoptimized
      referrerPolicy="no-referrer"
      className={cn('h-auto w-full', aspectClass, className)}
    />
  );
}
