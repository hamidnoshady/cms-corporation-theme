import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Info } from 'lucide-react';
import { formatDate, formatNumber } from '@eshobe/site-runtime';
import type {
  CommentDoc,
  ContentEntryDoc,
  ContentFieldSchema,
  ContentTypeDef,
  Locale,
  Media,
  SiteDescriptor,
  TaxonomyDef,
  TaxonomyTermDoc,
} from '@/lib/cms/types';
import { getDict } from '@/lib/i18n/dict';
import { localePath, mediaSrc, safeHref } from '@/lib/cms/urls';
import { RichText } from '@/components/blocks/RichText';
import { MediaFigure } from '@/components/blocks/MediaFigure';
import { GalleryGrid } from '@/components/blocks/GalleryGrid';
import { CommentsSection } from './CommentsSection';
import { GsapSection } from '@/components/motion/GsapMotion';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function entryHref(
  contentType: ContentTypeDef,
  entry: ContentEntryDoc,
  locale: Locale,
  defaultLocale: Locale,
): string {
  const archive = contentType.archiveSlug || contentType.key;
  const tpl = contentType.permalinkTemplate || '/{archive}/{slug}';
  const resolved = tpl
    .replace('{archive}', encodeURIComponent(archive))
    .replace('{slug}', encodeURIComponent(entry.slug))
    .replace('{id}', encodeURIComponent(entry.id));
  return localePath(resolved.startsWith('/') ? resolved : `/${resolved}`, locale, defaultLocale);
}

function formatFieldValue(
  value: unknown,
  field: ContentFieldSchema,
  locale: Locale,
): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (field.fieldType === 'boolean')
    return value ? (locale === 'fa' ? 'بله' : 'Yes') : locale === 'fa' ? 'خیر' : 'No';
  if (field.fieldType === 'number' && typeof value === 'number' && Number.isFinite(value)) {
    return formatNumber(value, locale);
  }
  if (
    field.fieldType === 'date' &&
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value))
  ) {
    return formatDate(value, locale);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' || typeof item === 'number' ? String(item) : ''))
      .filter(Boolean)
      .join(' · ');
  }
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return null;
}

export function CustomContentArchive({
  contentType,
  entries,
  locale,
  defaultLocale,
}: {
  contentType: ContentTypeDef;
  entries: ContentEntryDoc[];
  locale: Locale;
  defaultLocale: Locale;
}) {
  const t = getDict(locale);
  const title = contentType.pluralLabel || contentType.singularLabel || contentType.key;

  return (
    <GsapSection className="block-section">
      <div className="page-shell">
        <div className="mb-10" data-gsap="section-heading">
          <h1 className="t-display-2">{title}</h1>
        </div>

        {entries.length === 0 ? (
          <Alert data-gsap-item>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            <AlertDescription>{t.noContent}</AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => {
              const href = entryHref(contentType, entry, locale, defaultLocale);
              return (
                <Card
                  key={entry.id}
                  data-gsap-item
                  className="flex flex-col overflow-hidden transition-colors hover:border-[var(--border-strong)]"
                >
                  {typeof entry.heroImage === 'object' && mediaSrc(entry.heroImage) && (
                    <div className="border-b border-[var(--border)] bg-[var(--background-soft)]">
                      <MediaFigure
                        media={entry.heroImage as Media}
                        aspect="16/9"
                        preferredSize="medium"
                      />
                    </div>
                  )}
                  <CardHeader className="flex-1">
                    {entry.publishedAt && Number.isFinite(Date.parse(entry.publishedAt)) && (
                      <time className="t-caption text-[var(--muted)]" dateTime={entry.publishedAt}>
                        {formatDate(entry.publishedAt, locale)}
                      </time>
                    )}
                    <CardTitle className="t-h3 mt-2">
                      <Link
                        href={href}
                        className="hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      >
                        {entry.title}
                      </Link>
                    </CardTitle>
                    {entry.excerpt && (
                      <CardDescription className="mt-2">{entry.excerpt}</CardDescription>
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
        )}
      </div>
    </GsapSection>
  );
}

export function CustomContentEntryView({
  contentType,
  entry,
  comments,
  site,
  locale,
  defaultLocale,
}: {
  contentType: ContentTypeDef;
  entry: ContentEntryDoc;
  comments: CommentDoc[];
  site: SiteDescriptor;
  locale: Locale;
  defaultLocale: Locale;
}) {
  const t = getDict(locale);
  const archiveTitle = contentType.pluralLabel || contentType.singularLabel || contentType.key;
  const archiveHref = localePath(
    `/${encodeURIComponent(contentType.archiveSlug || contentType.key)}`,
    locale,
    defaultLocale,
  );

  const schemaFields = (contentType.fieldSchema ?? [])
    .map((field) => {
      const raw = entry.fieldValues?.[field.key];
      const formatted = formatFieldValue(raw, field, locale);
      if (!formatted) return null;
      return {
        key: field.key,
        label: field.label || field.key,
        value: formatted,
        href: field.fieldType === 'url' ? safeHref(raw) : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const terms = (entry.termRelations ?? [])
    .map((rel) => {
      const term = typeof rel.term === 'object' ? rel.term : null;
      const tax = typeof rel.taxonomy === 'object' ? rel.taxonomy : null;
      if (!term) return null;
      const taxArchive = tax?.archiveSlug || tax?.key;
      return {
        id: term.id,
        name: term.name,
        href: taxArchive
          ? localePath(
              `/${encodeURIComponent(taxArchive)}/${encodeURIComponent(term.slug)}`,
              locale,
              defaultLocale,
            )
          : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const related = (entry.outgoingRelations ?? [])
    .map((rel) => {
      if (rel.targetPost && typeof rel.targetPost === 'object' && rel.targetPost.slug) {
        return {
          key: `post-${rel.targetPost.id}`,
          title: rel.targetPost.title || rel.targetPost.slug,
          href: localePath(
            `/posts/${encodeURIComponent(rel.targetPost.slug)}`,
            locale,
            defaultLocale,
          ),
        };
      }
      if (rel.targetPage && typeof rel.targetPage === 'object' && rel.targetPage.slug) {
        return {
          key: `page-${rel.targetPage.id}`,
          title: rel.targetPage.title || rel.targetPage.slug,
          href: localePath(`/${encodeURIComponent(rel.targetPage.slug)}`, locale, defaultLocale),
        };
      }
      if (rel.targetEntry && typeof rel.targetEntry === 'object' && rel.targetEntry.slug) {
        const targetType =
          typeof rel.targetEntry.contentType === 'object'
            ? rel.targetEntry.contentType
            : contentType;
        return {
          key: `entry-${rel.targetEntry.id}`,
          title: rel.targetEntry.title,
          href: entryHref(targetType, rel.targetEntry, locale, defaultLocale),
        };
      }
      return null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <>
      <GsapSection className="block-section">
        <article className="page-shell max-w-4xl">
          <div className="mb-8" data-gsap="section-heading">
            <Button asChild variant="ghost" size="sm" className="mb-4 px-0 hover:bg-transparent">
              <Link href={archiveHref}>
                <ArrowLeft
                  size={15}
                  strokeWidth={1.5}
                  className="rtl:rotate-180"
                  aria-hidden="true"
                />
                {archiveTitle}
              </Link>
            </Button>
            <h1 className="t-display-2">{entry.title}</h1>
            {entry.excerpt && <p className="t-lead mt-4">{entry.excerpt}</p>}
            <div className="t-caption mt-4 flex flex-wrap items-center gap-3 text-[var(--muted)]">
              {entry.publishedAt && Number.isFinite(Date.parse(entry.publishedAt)) && (
                <time dateTime={entry.publishedAt}>{formatDate(entry.publishedAt, locale)}</time>
              )}
              {entry.authorName && <span>· {entry.authorName}</span>}
            </div>
            {terms.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {terms.map((term) =>
                  term.href ? (
                    <Badge key={term.id} variant="outline">
                      <Link href={term.href} className="hover:underline">
                        {term.name}
                      </Link>
                    </Badge>
                  ) : (
                    <Badge key={term.id} variant="outline">
                      {term.name}
                    </Badge>
                  ),
                )}
              </div>
            )}
          </div>

          {typeof entry.heroImage === 'object' && mediaSrc(entry.heroImage) && (
            <div className="product-frame mb-10" data-gsap-item>
              <MediaFigure media={entry.heroImage as Media} priority />
            </div>
          )}

          {schemaFields.length > 0 && (
            <Card className="mb-10" data-gsap-item>
              <CardHeader className="pb-3">
                <CardTitle className="t-h3">{t.details}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="pt-5">
                <dl className="grid gap-4 sm:grid-cols-2">
                  {schemaFields.map((field) => (
                    <div key={field.key} className="space-y-1">
                      <dt className="t-caption text-[var(--muted)]">{field.label}</dt>
                      <dd className="t-body-sm font-medium text-[var(--foreground)]">
                        {field.href ? (
                          <a
                            href={field.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4 hover:text-[var(--accent)]"
                          >
                            {field.value}
                          </a>
                        ) : (
                          field.value
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}

          {entry.body ? (
            <div className="max-w-3xl" data-gsap-item>
              <RichText data={entry.body} site={site} locale={locale} />
            </div>
          ) : entry.preservedHtml ? (
            <div className="max-w-3xl" data-gsap-item>
              <p className="t-body whitespace-pre-line">
                {stripHtmlToPlainText(entry.preservedHtml)}
              </p>
            </div>
          ) : null}

          {entry.gallery && entry.gallery.length > 0 && (
            <div className="mt-10">
              <GalleryGrid
                images={entry.gallery}
                columnsClass="sm:grid-cols-2 lg:grid-cols-3"
                locale={locale}
              />
            </div>
          )}

          {related.length > 0 && (
            <div className="mt-12" data-gsap-item>
              <Separator className="mb-8" />
              <h2 className="t-h2 mb-5">{t.relatedContent}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {related.map((item) => (
                  <Card
                    key={item.key}
                    className="transition-colors hover:border-[var(--border-strong)]"
                  >
                    <CardHeader className="py-4">
                      <CardTitle className="t-h3 text-base">
                        <Link
                          href={item.href}
                          className="inline-flex items-center gap-2 hover:underline"
                        >
                          {item.title}
                          <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                      </CardTitle>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </article>
      </GsapSection>

      <CommentsSection comments={comments} site={site} locale={locale} />
    </>
  );
}

export function TaxonomyTermArchive({
  taxonomy,
  term,
  entries,
  contentTypes,
  locale,
  defaultLocale,
}: {
  taxonomy: TaxonomyDef;
  term: TaxonomyTermDoc;
  entries: ContentEntryDoc[];
  contentTypes: ContentTypeDef[];
  locale: Locale;
  defaultLocale: Locale;
}) {
  const t = getDict(locale);
  const byId = new Map(contentTypes.map((ct) => [ct.id, ct]));

  return (
    <GsapSection className="block-section">
      <div className="page-shell">
        <div className="mb-10" data-gsap="section-heading">
          <p className="t-caption text-[var(--muted)]">
            {taxonomy.pluralLabel || taxonomy.singularLabel || taxonomy.key}
          </p>
          <h1 className="t-display-2 mt-2">{term.name}</h1>
          {term.description && <p className="t-lead mt-4 max-w-2xl">{term.description}</p>}
        </div>

        {entries.length === 0 ? (
          <Alert data-gsap-item>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            <AlertDescription>{t.noContent}</AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => {
              const ct =
                typeof entry.contentType === 'object'
                  ? entry.contentType
                  : entry.contentType
                    ? byId.get(entry.contentType)
                    : undefined;
              const href = ct
                ? entryHref(ct, entry, locale, defaultLocale)
                : localePath(`/${encodeURIComponent(entry.slug)}`, locale, defaultLocale);
              return (
                <Card key={entry.id} data-gsap-item>
                  <CardHeader>
                    <CardTitle className="t-h3">
                      <Link href={href} className="hover:underline underline-offset-4">
                        {entry.title}
                      </Link>
                    </CardTitle>
                    {entry.excerpt && <CardDescription>{entry.excerpt}</CardDescription>}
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
        )}
      </div>
    </GsapSection>
  );
}
