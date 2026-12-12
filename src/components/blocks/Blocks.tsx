import Link from 'next/link';
import { ArrowUpRight, Check, Info, Mail, MapPin, Phone, Clock } from 'lucide-react';
import { formatDate, formatNumber, toLocaleDigits } from '@eshobe/site-runtime';
import type { Block, FormDoc, Media, PageDoc, Snapshot } from '@/lib/cms/types';
import { getDict } from '@/lib/i18n/dict';
import { actionEvent, linkHref, localePath, mediaSrc, safeHref, settingBool } from '@/lib/cms/urls';
import { cmsFormConfigured, leadConfigured } from '@/lib/integrations/leads';
import { cmsFormFields, leadFields } from '@/lib/integrations/form-schema';
import { plainText, RichText } from './RichText';
import { MediaFigure } from './MediaFigure';
import { GalleryGrid } from './GalleryGrid';
import { DemoForm } from '../forms/DemoForm';
import { GsapSection } from '../motion/GsapMotion';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const supported = new Set([
  'content',
  'mediaBlock',
  'cta',
  'features',
  'testimonials',
  'faq',
  'contact',
  'formBlock',
  'gallery',
  'team',
  'pricing',
  'logos',
  'archive',
]);

const MEDIA_SIZE_CLASS: Record<string, string> = {
  narrow: 'max-w-2xl mx-auto',
  content: 'max-w-4xl mx-auto',
  wide: 'max-w-5xl mx-auto',
  full: 'max-w-none',
};

const columns = (value: Block['columns']) =>
  value === '2'
    ? 'md:grid-cols-2'
    : value === '4'
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : 'sm:grid-cols-2 lg:grid-cols-3';

export function LeadSection({ snap, form = snap.form }: { snap: Snapshot; form?: FormDoc | null }) {
  const hasPrivacy = Boolean(snap.demo || snap.pages.privacy);
  const useBizamiz = leadConfigured() && hasPrivacy;
  const useCms = !useBizamiz && cmsFormConfigured() && Boolean(form?.id);
  const mode: 'bizamiz' | 'cms' = useCms ? 'cms' : 'bizamiz';
  const fields =
    useCms || (!useBizamiz && form?.fields?.length)
      ? cmsFormFields(form)
      : leadFields(form, snap.locale);
  const ready = (useBizamiz || useCms) && !snap.preview && !snap.showcase && fields.length > 0;

  return (
    <DemoForm
      locale={snap.locale}
      fields={fields}
      ready={ready}
      showcase={snap.showcase}
      mode={mode}
      hasPrivacy={hasPrivacy}
      privacyHref={localePath('/privacy', snap.locale, snap.site.defaultLocale)}
      formId={form?.id}
      submitLabel={form?.submitButtonLabel}
      confirmationMessage={plainText(form?.confirmationMessage) || undefined}
    />
  );
}

function Content({ block, snap }: { block: Block; snap: Snapshot }) {
  const { site, locale } = snap;
  const t = getDict(locale);

  switch (block.blockType) {
    case 'content':
      return (
        <div className="grid gap-10 md:grid-cols-12">
          {Array.isArray(block.columns) &&
            block.columns.map((col, i) => {
              const width =
                {
                  oneQuarter: 'md:col-span-3',
                  oneThird: 'md:col-span-4',
                  half: 'md:col-span-6',
                  twoThirds: 'md:col-span-8',
                  threeQuarters: 'md:col-span-9',
                  full: 'md:col-span-12',
                }[col.size ?? 'full'] ?? 'md:col-span-12';
              const href = col.enableLink ? linkHref(col.link, site, locale) : null;
              return (
                <div className={`${width} min-w-0`} key={i} data-gsap-item>
                  <RichText data={col.richText} site={site} locale={locale} />
                  {href && (
                    <Button asChild variant="secondary" className="mt-6">
                      <Link href={href}>
                        {col.link?.label ?? t.readMore}
                        <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </Button>
                  )}
                </div>
              );
            })}
        </div>
      );

    case 'features':
      return (
        <div className={`grid gap-px feature-grid ${columns(block.columns)}`}>
          {block.items?.map((item, i) => (
            <article className="feature-item" key={i} data-gsap-item>
              <div className="feature-number">
                {typeof item.icon === 'object' && mediaSrc(item.icon) ? (
                  <span className="w-8">
                    <MediaFigure media={item.icon} preferredSize="thumbnail" />
                  </span>
                ) : (
                  formatNumber(i + 1, locale, { minimumIntegerDigits: 2 })
                )}
              </div>
              <h3 className="t-h3 mt-6">{item.title}</h3>
              <p className="t-body-sm mt-3 text-[var(--muted)]">{item.description}</p>
            </article>
          ))}
        </div>
      );

    case 'mediaBlock': {
      const sizeClass = MEDIA_SIZE_CLASS[block.size ?? 'wide'] ?? MEDIA_SIZE_CLASS.wide;
      return (
        <figure className={sizeClass} data-gsap-item>
          <div className="product-frame">
            <MediaFigure
              media={block.media}
              aspect={block.aspect}
              preferredSize={block.size === 'full' ? undefined : 'large'}
            />
          </div>
          {block.caption && (
            <figcaption className="mt-5">
              {typeof block.caption === 'string' ? (
                <p className="t-body-sm text-[var(--muted)]">{block.caption}</p>
              ) : (
                <RichText data={block.caption} site={site} locale={locale} />
              )}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'cta':
      return (
        <Card className="cta-panel" data-gsap-item>
          <div className="mx-auto max-w-2xl">
            <RichText data={block.richText} site={site} locale={locale} />
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {block.links?.map(({ link }, i) => {
                const href = linkHref(link, site, locale);
                return (
                  href && (
                    <Button key={i} asChild size="lg" variant={i ? 'secondary' : 'default'}>
                      <Link href={href} data-analytics-event={actionEvent(href, site, locale)}>
                        {link.label}
                        <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </Button>
                  )
                );
              })}
            </div>
          </div>
        </Card>
      );

    case 'faq': {
      const validFaq = block.items?.filter((i) => i.question && i.answer) ?? [];
      return (
        <Accordion type="multiple" className="w-full" data-gsap-item>
          {validFaq.map((item, i) => (
            <AccordionItem key={i} value={`faq-${i}`}>
              <AccordionTrigger className="t-h3 text-start">{item.question}</AccordionTrigger>
              <AccordionContent className="t-body-sm text-[var(--muted)] leading-relaxed">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      );
    }

    case 'testimonials':
      return (
        <div className="grid gap-6 md:grid-cols-2">
          {block.items
            ?.filter((item) => item.quote && item.author)
            .map((item, i) => (
              <Card key={i} data-gsap-item>
                <CardContent className="p-6 md:p-7">
                  <blockquote className="t-body text-[var(--foreground)]">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="mt-6 flex items-center gap-3">
                    {typeof item.avatar === 'object' && mediaSrc(item.avatar) && (
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[var(--border)]">
                        <MediaFigure media={item.avatar} aspect="1/1" preferredSize="thumbnail" />
                      </span>
                    )}
                    <span>
                      <span className="block font-medium text-[var(--foreground)]">
                        {item.author}
                      </span>
                      {item.role && (
                        <span className="t-body-sm text-[var(--muted)]">{item.role}</span>
                      )}
                    </span>
                  </figcaption>
                </CardContent>
              </Card>
            ))}
        </div>
      );

    case 'pricing':
      return (
        <>
          <Alert className="mb-6" data-gsap-item>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            <AlertDescription>{t.illustrative}</AlertDescription>
          </Alert>
          <div className="grid gap-6 lg:grid-cols-3">
            {block.plans?.map((plan, i) => {
              const href = plan.enableLink ? linkHref(plan.link, site, locale) : null;
              return (
                <Card
                  key={i}
                  data-gsap-item
                  className={`flex flex-col ${plan.featured ? 'border-[var(--accent)]' : ''}`}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between gap-3">
                      <CardTitle className="t-h3">{plan.name}</CardTitle>
                      {plan.featured && <Badge variant="accent">{t.recommended}</Badge>}
                    </div>
                    {typeof plan.price === 'number' && Number.isFinite(plan.price) && (
                      <p className="t-h2 mt-4">
                        {formatNumber(plan.price, locale)}{' '}
                        <span className="t-body-sm font-normal text-[var(--muted)]">
                          {plan.unit}
                        </span>
                      </p>
                    )}
                    {plan.period && <CardDescription>{plan.period}</CardDescription>}
                  </CardHeader>
                  <Separator />
                  <CardContent className="flex-1 pt-6">
                    <ul className="space-y-3">
                      {plan.features?.map((feature, n) => (
                        <li className="t-body-sm flex items-start gap-2.5" key={n}>
                          <Check
                            size={17}
                            strokeWidth={1.5}
                            aria-hidden="true"
                            className="mt-1 shrink-0 text-[var(--foreground)]"
                          />
                          <span>{typeof feature === 'string' ? feature : feature.feature}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  {href && (
                    <CardFooter>
                      <Button
                        asChild
                        variant={plan.featured ? 'default' : 'secondary'}
                        className="w-full"
                      >
                        <Link href={href}>
                          {plan.link?.label ?? t.demo}
                          <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardFooter>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      );

    case 'logos':
      return (
        <div className="flex flex-wrap items-center justify-center gap-10" data-gsap-item>
          {block.logos?.map((media, i) => (
            <div className="max-w-32 opacity-80 transition-opacity hover:opacity-100" key={i}>
              <MediaFigure media={media} preferredSize="thumbnail" />
            </div>
          ))}
        </div>
      );

    case 'gallery':
      return (
        <GalleryGrid
          images={block.images ?? []}
          columnsClass={columns(block.columns)}
          locale={locale}
        />
      );

    case 'team':
      return (
        <div className={`grid gap-6 ${columns(block.columns)}`}>
          {block.members?.map((member, i) => (
            <Card key={i} data-gsap-item className="overflow-hidden">
              {member.photo && (
                <div className="border-b border-[var(--border)] bg-[var(--background-soft)]">
                  <MediaFigure media={member.photo} aspect="4/3" preferredSize="medium" />
                </div>
              )}
              <CardHeader>
                <CardTitle className="t-h3">{member.name}</CardTitle>
                {member.role && <CardDescription>{member.role}</CardDescription>}
              </CardHeader>
              {member.bio && (
                <CardContent>
                  <p className="t-body-sm text-[var(--foreground-body)]">{member.bio}</p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      );

    case 'contact':
      return (
        <Card className="max-w-2xl" data-gsap-item>
          <CardContent className="p-6 md:p-7">
            <address className="not-italic t-body space-y-4">
              {block.address && (
                <p className="flex items-start gap-3 whitespace-pre-line">
                  <MapPin
                    size={18}
                    strokeWidth={1.5}
                    className="mt-1 shrink-0 text-[var(--muted)]"
                    aria-hidden="true"
                  />
                  <span>{block.address}</span>
                </p>
              )}
              {block.phones?.map((phone, i) => {
                const value = typeof phone === 'string' ? phone : phone.phone;
                const href = value && safeHref(`tel:${value.replace(/[\s()-]/g, '')}`);
                return (
                  href && (
                    <a
                      className="inline-flex min-h-11 items-center gap-3 underline underline-offset-4 hover:text-[var(--accent)]"
                      key={i}
                      href={href}
                      dir="ltr"
                    >
                      <Phone
                        size={18}
                        strokeWidth={1.5}
                        className="shrink-0 text-[var(--muted)]"
                        aria-hidden="true"
                      />
                      {toLocaleDigits(value!, locale)}
                    </a>
                  )
                );
              })}
              {block.email && safeHref(`mailto:${block.email}`) && (
                <div>
                  <a
                    href={`mailto:${block.email}`}
                    className="inline-flex min-h-11 items-center gap-3 underline underline-offset-4 hover:text-[var(--accent)]"
                    dir="ltr"
                  >
                    <Mail
                      size={18}
                      strokeWidth={1.5}
                      className="shrink-0 text-[var(--muted)]"
                      aria-hidden="true"
                    />
                    {block.email}
                  </a>
                </div>
              )}
              {block.hours && (
                <p className="flex items-start gap-3 text-[var(--muted)] t-body-sm">
                  <Clock
                    size={18}
                    strokeWidth={1.5}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{block.hours}</span>
                </p>
              )}
            </address>
          </CardContent>
        </Card>
      );

    case 'formBlock':
      return (
        <div className="mx-auto max-w-3xl" data-gsap-item>
          {block.enableIntro && (
            <div className="mb-8">
              <RichText data={block.introContent} site={site} locale={locale} />
            </div>
          )}
          {typeof block.form === 'object' ? (
            <LeadSection snap={snap} form={block.form} />
          ) : (
            <Alert>
              <Info size={16} strokeWidth={1.5} aria-hidden="true" />
              <AlertDescription>{t.noContent}</AlertDescription>
            </Alert>
          )}
        </div>
      );

    case 'archive':
      return (
        <>
          <RichText data={block.introContent} site={site} locale={locale} />
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {block.selectedDocs?.map((ref, i) => {
              const doc = ref.value as PageDoc | undefined;
              if (
                !doc ||
                typeof doc === 'string' ||
                !doc.slug ||
                (!snap.preview && doc._status !== 'published')
              )
                return null;
              const href = localePath(
                `/posts/${encodeURIComponent(doc.slug)}`,
                locale,
                site.defaultLocale,
              );
              return (
                <Card
                  key={doc.id ?? i}
                  data-gsap-item
                  className="flex flex-col overflow-hidden transition-colors hover:border-[var(--border-strong)]"
                >
                  {typeof doc.meta?.image === 'object' && mediaSrc(doc.meta.image) && (
                    <div className="border-b border-[var(--border)] bg-[var(--background-soft)]">
                      <MediaFigure
                        media={doc.meta.image as Media}
                        aspect="16/9"
                        preferredSize="medium"
                      />
                    </div>
                  )}
                  <CardHeader className="flex-1">
                    {doc.publishedAt && Number.isFinite(Date.parse(doc.publishedAt)) && (
                      <time className="t-caption text-[var(--muted)]" dateTime={doc.publishedAt}>
                        {formatDate(doc.publishedAt, locale)}
                      </time>
                    )}
                    <CardTitle className="t-h3 mt-2">
                      <Link
                        href={href}
                        className="hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      >
                        {doc.title}
                      </Link>
                    </CardTitle>
                    {doc.meta?.description && (
                      <CardDescription className="mt-2">{doc.meta.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardFooter>
                    <Button asChild variant="ghost" size="sm" className="px-0 hover:bg-transparent">
                      <Link href={href}>
                        {t.readMore}
                        <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </>
      );

    default:
      return null;
  }
}

export function Blocks({ blocks, snap }: { blocks?: Block[]; snap: Snapshot }) {
  const showNumbers = settingBool(snap.site, 'showSectionNumbers', true);

  return (blocks ?? []).slice(0, 100).map((block, index) => {
    if (
      !supported.has(block.blockType) ||
      (snap.site.blocks && !snap.site.blocks.includes(block.blockType))
    ) {
      console.warn('Apex: unsupported CMS block omitted', String(block.blockType).slice(0, 40));
      return null;
    }
    const empty =
      (['features', 'testimonials', 'faq'].includes(block.blockType) && !block.items?.length) ||
      (block.blockType === 'logos' && !block.logos?.length) ||
      (block.blockType === 'team' && !block.members?.length);
    if (empty) return null;

    return (
      <GsapSection
        key={block.id ?? index}
        className={`block-section ${block.blockType === 'cta' ? 'block-cta' : ''}`}
      >
        <div className="page-shell">
          {block.heading && (
            <div className="section-heading" data-gsap="section-heading">
              {showNumbers && (
                <p className="section-index" aria-hidden="true">
                  {formatNumber(index + 1, snap.locale, { minimumIntegerDigits: 2 })}.
                </p>
              )}
              <div>
                <h2 className="t-h2">{block.heading}</h2>
                {block.intro && <p className="t-lead mt-4 max-w-2xl">{block.intro}</p>}
              </div>
            </div>
          )}
          <Content block={block} snap={snap} />
        </div>
      </GsapSection>
    );
  });
}
