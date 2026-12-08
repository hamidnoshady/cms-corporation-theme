import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { RichText } from '../blocks/RichText';
import { MediaFigure } from '../blocks/MediaFigure';
import { GsapHero } from '../motion/GsapMotion';
import { Button } from '@/components/ui/button';
import { actionEvent, brandingLogos, linkHref, mediaSrc, setting } from '@/lib/cms/urls';
import { getDict } from '@/lib/i18n/dict';
import type { PageDoc, Snapshot } from '@/lib/cms/types';

export function Hero({
  page,
  snap,
  home = false,
}: {
  page: PageDoc;
  snap: Snapshot;
  home?: boolean;
}) {
  const { site, locale } = snap;
  const t = getDict(locale);
  const media = page.hero?.media ?? (home ? snap.productMedia : null);
  const showMedia = !!mediaSrc(media);
  const hero = page.hero;
  const { home: homeLogo } = brandingLogos(site);
  const explicitHomeLogo = home && mediaSrc(site.branding?.homeLogo) ? homeLogo : null;

  if (hero?.type === 'none')
    return (
      <div className="page-shell pt-12">
        <h1 className="t-display-2">{page.title}</h1>
      </div>
    );

  return (
    <GsapHero className={`hero-section ${home ? 'hero-home' : 'hero-page'}`}>
      {home && <div className="hero-mesh" data-gsap="hero-mesh" aria-hidden="true" />}
      <div className="page-shell relative z-10">
        <div className="hero-copy">
          {explicitHomeLogo && (
            <div data-gsap="hero-logo" className="mb-6 flex justify-center">
              <Image
                unoptimized
                referrerPolicy="no-referrer"
                src={explicitHomeLogo}
                alt={site.branding?.displayName ?? site.name}
                width={120}
                height={48}
                className="h-12 w-auto object-contain"
              />
            </div>
          )}
          {home && (
            <p className="t-caption hero-eyebrow" data-gsap="hero-eyebrow">
              {setting(site, 'heroEyebrow', locale, site.branding?.tagline ?? site.name)}
            </p>
          )}
          <div data-gsap="hero-title">
            {hero?.richText ? (
              <RichText data={hero.richText} site={site} locale={locale} hero />
            ) : (
              <h1 className="t-display-2">{page.title}</h1>
            )}
          </div>
          {!!hero?.links?.length && (
            <div
              data-gsap="hero-actions"
              className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"
            >
              {hero.links.slice(0, 2).map(({ link }, i) => {
                const href = linkHref(link, site, locale);
                return href && link.label ? (
                  <Button
                    key={i}
                    asChild
                    size="lg"
                    variant={i === 0 ? 'default' : 'outline'}
                  >
                    <Link
                      href={href}
                      data-analytics-event={actionEvent(href, site, locale)}
                    >
                      {link.label}
                      {i === 0 && (
                        <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </Link>
                  </Button>
                ) : null;
              })}
            </div>
          )}
        </div>
        {showMedia && (
          <figure
            id="product"
            data-gsap="hero-media"
            className="product-figure scroll-mt-24"
          >
            <div className="product-frame">
              <MediaFigure media={media} priority />
            </div>
            <figcaption className="mt-4 t-body-sm mx-auto max-w-3xl text-center text-[var(--muted)]">
              {setting(site, 'productCaption', locale, t.product)}
            </figcaption>
          </figure>
        )}
      </div>
    </GsapHero>
  );
}
