import Image from 'next/image';
import type { Media } from '@/lib/cms/types';
import { mediaSrc } from '@/lib/cms/urls';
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
  className = '',
}: {
  media?: Media | string | null;
  priority?: boolean;
  aspect?: string;
  className?: string;
}) {
  const src = mediaSrc(media);
  if (!src || !media || typeof media === 'string') return null;

  const aspectClass = aspect && ASPECT_CLASSES[aspect] ? ASPECT_CLASSES[aspect] : 'object-contain';

  return (
    <Image
      src={src}
      alt={media.alt ?? ''}
      width={media.width && media.width > 0 ? media.width : 1500}
      height={media.height && media.height > 0 ? media.height : 1000}
      sizes="(max-width: 640px) 100vw, (max-width: 1200px) 90vw, 1104px"
      priority={priority}
      loading={priority ? 'eager' : undefined}
      unoptimized
      referrerPolicy="no-referrer"
      className={cn('h-auto w-full', aspectClass, className)}
    />
  );
}
