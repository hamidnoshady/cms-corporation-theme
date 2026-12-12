import Link from 'next/link';
import { ArrowUpRight, Info, Search } from 'lucide-react';
import { formatDate, formatNumber } from '@eshobe/site-runtime';
import type { Locale } from '@/lib/cms/types';
import type { SearchItem } from '@/lib/cms/search';
import { getDict } from '@/lib/i18n/dict';
import { localePath } from '@/lib/cms/urls';
import { GsapSection } from '@/components/motion/GsapMotion';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function SearchView({
  query,
  results,
  locale,
  defaultLocale,
}: {
  query: string;
  results: Omit<SearchItem, 'keywords'>[];
  locale: Locale;
  defaultLocale: Locale;
}) {
  const t = getDict(locale);
  const trimmed = query.trim();
  const action = localePath('/search', locale, defaultLocale);

  const kindLabel = (item: Omit<SearchItem, 'keywords'>) => {
    if (item.section) return item.section;
    if (item.kind === 'post') return t.searchTypePost;
    if (item.kind === 'entry') return t.searchTypeEntry;
    return t.searchTypePage;
  };

  return (
    <GsapSection className="block-section">
      <div className="page-shell max-w-4xl">
        <div className="mb-8" data-gsap="section-heading">
          <h1 className="t-display-2">{t.search}</h1>
          <form
            action={action}
            method="GET"
            role="search"
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <Input
              type="search"
              name="q"
              defaultValue={trimmed}
              placeholder={t.searchPlaceholder}
              aria-label={t.search}
              className="flex-1"
            />
            <Button type="submit" size="lg" className="shrink-0">
              <Search size={17} strokeWidth={1.5} aria-hidden="true" />
              {t.search}
            </Button>
          </form>
        </div>

        {!trimmed ? (
          <Alert data-gsap-item>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            <AlertDescription>{t.searchEmpty}</AlertDescription>
          </Alert>
        ) : results.length === 0 ? (
          <Alert data-gsap-item>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            <AlertDescription>{t.searchNoResults}</AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            <p className="t-body-sm text-[var(--muted)]" data-gsap-item>
              {formatNumber(results.length, locale)} {t.searchResultsCount}
            </p>
            <div className="grid gap-4">
              {results.map((doc) => {
                const dateStr =
                  doc.publishedAt && Number.isFinite(Date.parse(doc.publishedAt))
                    ? formatDate(doc.publishedAt, locale)
                    : null;
                const metaLine = [kindLabel(doc), dateStr].filter(Boolean).join(' · ');
                return (
                  <Card
                    key={doc.id}
                    data-gsap-item
                    className="transition-colors hover:border-[var(--border-strong)]"
                  >
                    <CardHeader>
                      <p className="t-caption text-[var(--muted)]">{metaLine}</p>
                      <CardTitle className="t-h3 mt-1">
                        <Link
                          href={doc.href}
                          className="hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          {doc.title}
                        </Link>
                      </CardTitle>
                      {doc.description && (
                        <CardDescription className="mt-1">{doc.description}</CardDescription>
                      )}
                    </CardHeader>
                    <CardFooter>
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="px-0 hover:bg-transparent"
                      >
                        <Link href={doc.href}>
                          {t.readMore}
                          <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </GsapSection>
  );
}
