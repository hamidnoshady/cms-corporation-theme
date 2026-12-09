'use client';

import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { Locale, Media } from '@/lib/cms/types';
import { mediaSrc } from '@/lib/cms/urls';
import { getDict } from '@/lib/i18n/dict';
import { MediaFigure } from './MediaFigure';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function GalleryGrid({
  images,
  columnsClass,
  locale,
}: {
  images: (Media | string)[];
  columnsClass: string;
  locale: Locale;
}) {
  const t = getDict(locale);
  const [selected, setSelected] = useState<Media | null>(null);

  const valid = images.filter(
    (item): item is Media => typeof item === 'object' && !!mediaSrc(item),
  );
  if (!valid.length) return null;

  return (
    <>
      <div className={`grid gap-6 ${columnsClass}`}>
        {valid.map((media, i) => (
          <figure
            key={media.id ?? i}
            data-gsap-item
            className="group relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background-soft)] transition-colors hover:border-[var(--border-strong)]"
          >
            <button
              type="button"
              onClick={() => setSelected(media)}
              aria-label={media.alt ? `${t.zoomImage}: ${media.alt}` : t.zoomImage}
              className="relative block w-full text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <MediaFigure media={media} aspect="4/3" preferredSize="medium" />
              <span className="absolute end-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)]/90 text-[var(--foreground)] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                <Maximize2 size={15} strokeWidth={1.5} aria-hidden="true" />
              </span>
            </button>
          </figure>
        ))}
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-4xl" closeLabel={t.close}>
          <DialogHeader>
            <DialogTitle className="text-base">{selected?.alt || t.product}</DialogTitle>
            <DialogDescription className="sr-only">{t.zoomImage}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background-soft)]">
              <MediaFigure media={selected} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
