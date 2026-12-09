'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Info, Search } from 'lucide-react';
import { formatDate } from '@eshobe/site-runtime';
import type { CategoryDoc, Locale, Media, PageDoc } from '@/lib/cms/types';
import { getDict } from '@/lib/i18n/dict';
import { localePath, mediaSrc } from '@/lib/cms/urls';
import { MediaFigure } from '@/components/blocks/MediaFigure';
import { GsapSection } from '@/components/motion/GsapMotion';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

function postCategoryIds(post: PageDoc): string[] {
  return (post.categories ?? [])
    .map((c) => (typeof c === 'string' ? c : c.id))
    .filter((id): id is string => Boolean(id));
}

function postCategoryLabels(post: PageDoc, categories: CategoryDoc[]): string[] {
  const byId = new Map(categories.map((c) => [c.id, c.title ?? c.name ?? c.slug]));
  return (post.categories ?? [])
    .map((c) => (typeof c === 'string' ? byId.get(c) : (c.title ?? c.name ?? c.slug)))
    .filter((v): v is string => Boolean(v));
}

export function BlogIndex({
  posts,
  categories,
  locale,
  defaultLocale,
  initialCategory,
}: {
  posts: PageDoc[];
  categories: CategoryDoc[];
  locale: Locale;
  defaultLocale: Locale;
  initialCategory?: string;
}) {
  const t = getDict(locale);
  const resolvedInitial = useMemo(() => {
    if (!initialCategory) return 'all';
    const needle = initialCategory.trim().toLowerCase();
    if (!needle) return 'all';
    const match = categories.find(
      (cat) => cat.id === initialCategory || cat.slug.toLowerCase() === needle,
    );
    return match ? match.id : 'all';
  }, [categories, initialCategory]);
  const [activeCategory, setActiveCategory] = useState<string>(resolvedInitial);

  const visiblePosts = useMemo(() => {
    if (activeCategory === 'all') return posts;
    return posts.filter((post) => postCategoryIds(post).includes(activeCategory));
  }, [activeCategory, posts]);

  return (
    <GsapSection className="block-section">
      <div className="page-shell">
        <div
          className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
          data-gsap="section-heading"
        >
          <div>
            <h1 className="t-display-2">{t.blog}</h1>
            <p className="t-lead mt-4 max-w-2xl">{t.searchPlaceholder}</p>
          </div>
          <Button asChild variant="secondary">
            <Link href={localePath('/search', locale, defaultLocale)}>
              <Search size={16} strokeWidth={1.5} aria-hidden="true" />
              {t.search}
            </Link>
          </Button>
        </div>

        {categories.length > 0 && (
          <div className="mb-8" data-gsap-item>
            <Tabs value={activeCategory} onValueChange={setActiveCategory}>
              <TabsList aria-label={t.blog}>
                <TabsTrigger value="all">{t.allCategories}</TabsTrigger>
                {categories.map((cat) => (
                  <TabsTrigger key={cat.id} value={cat.id}>
                    {cat.title ?? cat.name ?? cat.slug}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        )}

        {visiblePosts.length === 0 ? (
          <Alert data-gsap-item>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            <AlertDescription>{t.postsEmpty}</AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visiblePosts.map((post, index) => {
              const href = localePath(
                `/posts/${encodeURIComponent(post.slug)}`,
                locale,
                defaultLocale,
              );
              const cats = postCategoryLabels(post, categories);
              const dateStr =
                post.publishedAt && Number.isFinite(Date.parse(post.publishedAt))
                  ? formatDate(post.publishedAt, locale)
                  : null;
              const metaLine = [dateStr, cats[0]].filter(Boolean).join(' · ');

              return (
                <Card
                  key={post.id}
                  data-gsap-item
                  className="flex flex-col overflow-hidden transition-colors hover:border-[var(--border-strong)]"
                >
                  {typeof post.meta?.image === 'object' && mediaSrc(post.meta.image) && (
                    <div className="border-b border-[var(--border)] bg-[var(--background-soft)]">
                      <MediaFigure
                        media={post.meta.image as Media}
                        aspect="16/9"
                        preferredSize="medium"
                        priority={index === 0}
                      />
                    </div>
                  )}
                  <CardHeader className="flex-1">
                    {metaLine && <p className="t-caption text-[var(--muted)]">{metaLine}</p>}
                    <CardTitle className="t-h3 mt-2">
                      <Link
                        href={href}
                        className="hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      >
                        {post.title}
                      </Link>
                    </CardTitle>
                    {post.meta?.description && (
                      <CardDescription className="mt-2">{post.meta.description}</CardDescription>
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
