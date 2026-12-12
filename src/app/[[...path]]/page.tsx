import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { cache, Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  findContentTypeByArchive,
  findTaxonomyByArchive,
  getApprovedComments,
  getContentEntries,
  getContentEntryBySlug,
  getPageBySlug,
  getSite,
  getTaxonomyTermAndEntries,
  isSiteSuspended,
  loadSnapshot,
  resolveRedirect,
  searchContent,
  slotForPath,
} from '@/lib/cms/source';
import { buildSearchIndex, filterSearchItems } from '@/lib/cms/search';
import { localePath, pagePath, splitPath } from '@/lib/cms/urls';
import { getDict } from '@/lib/i18n/dict';
import { Hero } from '@/components/sections/Hero';
import { Blocks, LeadSection } from '@/components/blocks/Blocks';
import { RichText } from '@/components/blocks/RichText';
import { PublishedPricing } from '@/components/sections/PublishedPricing';
import { BlogIndex } from '@/components/cms/BlogIndex';
import { SearchView } from '@/components/cms/SearchView';
import { CommentsSection } from '@/components/cms/CommentsSection';
import {
  CustomContentArchive,
  CustomContentEntryView,
  TaxonomyTermArchive,
} from '@/components/cms/CustomContentView';
import { Button } from '@/components/ui/button';
import { pageMetadata, structuredData } from '@/lib/seo';
import SectionLoading from '@/components/chrome/SectionLoading';
import type {
  ContentEntryDoc,
  ContentTypeDef,
  PageDoc,
  SlotKey,
  Snapshot,
  TaxonomyDef,
  TaxonomyTermDoc,
} from '@/lib/cms/types';

type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

type ResolvedRoute =
  | { kind: 'holding'; snap: Snapshot }
  | { kind: 'blog'; snap: Snapshot }
  | { kind: 'search'; snap: Snapshot }
  | {
      kind: 'page';
      page: PageDoc;
      snap: Snapshot;
      route: string;
      post: boolean;
      slot?: SlotKey;
    }
  | {
      kind: 'custom-archive';
      contentType: ContentTypeDef;
      entries: ContentEntryDoc[];
      snap: Snapshot;
      route: string;
    }
  | {
      kind: 'custom-entry';
      contentType: ContentTypeDef;
      entry: ContentEntryDoc;
      snap: Snapshot;
      route: string;
    }
  | {
      kind: 'taxonomy-term';
      taxonomy: TaxonomyDef;
      term: TaxonomyTermDoc;
      entries: ContentEntryDoc[];
      snap: Snapshot;
      route: string;
    };

const resolve = cache(async (path: string[]): Promise<ResolvedRoute> => {
  const hdrs = await headers();
  const requestPath = hdrs.get('x-apex-path');
  const requestSearch = hdrs.get('x-apex-search') ?? '';
  let parts = path;
  if (requestPath) {
    try {
      parts = requestPath.split('/').filter(Boolean).map(decodeURIComponent);
    } catch {
      notFound();
    }
  }
  if (parts.some((part) => /[/\\\u0000-\u001f]/.test(part))) notFound();

  const site = await getSite();
  const { locale, slug } = splitPath(parts, site.defaultLocale);
  if (slug.includes('..') || slug.startsWith('_') || slug.split('/').length > 2) notFound();

  const snap = await loadSnapshot(locale);
  if (isSiteSuspended(site)) {
    return { kind: 'holding', snap };
  }

  const defaultLocale = site.defaultLocale ?? 'fa';
  const actual = '/' + parts.map(encodeURIComponent).join('/');

  if (slug === 'blog' || slug === 'posts') {
    const expected = localePath(`/${slug}`, locale, defaultLocale);
    if (actual !== expected && !snap.preview) permanentRedirect(expected);
    return { kind: 'blog', snap };
  }

  if (slug === 'search') {
    const expected = localePath('/search', locale, defaultLocale);
    if (actual !== expected && !snap.preview) permanentRedirect(expected);
    return { kind: 'search', snap };
  }

  const route = slug === 'home' ? '/' : `/${slug}`;
  const slot = slotForPath(route);
  const isPostPath = slug.startsWith('posts/') || slug.startsWith('blog/');
  const postSlug = slug.startsWith('posts/')
    ? slug.slice(6)
    : slug.startsWith('blog/')
      ? slug.slice(5)
      : '';

  const page = slot
    ? snap.pages[slot]
    : await getPageBySlug(isPostPath ? postSlug : slug, snap, isPostPath ? 'posts' : 'pages');

  if (page) {
    const canonicalPath = isPostPath
      ? `/posts/${encodeURIComponent(postSlug)}`
      : pagePath(page.id, page.slug, site);
    const expected = localePath(slot ? route : canonicalPath, locale, defaultLocale);
    if (actual !== expected && !snap.preview) permanentRedirect(expected);
    return {
      kind: 'page',
      page,
      snap,
      route: slot ? route : canonicalPath,
      post: isPostPath,
      slot,
    };
  }

  // Fallback to CMS custom content types & taxonomies
  const segments = slug.split('/').filter(Boolean);
  if (segments.length === 1) {
    const ct = findContentTypeByArchive(segments[0], snap);
    if (ct && ct.hasArchive !== false) {
      const entries = await getContentEntries(ct, snap);
      const canonical = `/${encodeURIComponent(ct.archiveSlug || ct.key)}`;
      return { kind: 'custom-archive', contentType: ct, entries, snap, route: canonical };
    }
  } else if (segments.length === 2) {
    const ct = findContentTypeByArchive(segments[0], snap);
    if (ct) {
      const entry = await getContentEntryBySlug(ct, segments[1], snap);
      if (entry) {
        const canonical = `/${encodeURIComponent(ct.archiveSlug || ct.key)}/${encodeURIComponent(entry.slug)}`;
        return { kind: 'custom-entry', contentType: ct, entry, snap, route: canonical };
      }
    }
    const tax = findTaxonomyByArchive(segments[0], snap);
    if (tax) {
      const resolved = await getTaxonomyTermAndEntries(tax, segments[1], snap);
      if (resolved) {
        const canonical = `/${encodeURIComponent(tax.archiveSlug || tax.key)}/${encodeURIComponent(resolved.term.slug)}`;
        return {
          kind: 'taxonomy-term',
          taxonomy: tax,
          term: resolved.term,
          entries: resolved.entries,
          snap,
          route: canonical,
        };
      }
    }
  }

  // Before returning 404, check per-site CMS redirects
  const redirectTarget = await resolveRedirect(requestPath ?? actual, requestSearch, snap);
  if (redirectTarget) {
    permanentRedirect(redirectTarget);
  }

  notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { path = [] } = await params;
  const result = await resolve(path);
  const t = getDict(result.snap.locale);

  switch (result.kind) {
    case 'holding':
      return {
        title: result.snap.site.name,
        robots: { index: false, follow: false },
      };
    case 'blog':
      return {
        title: t.blog,
        description: result.snap.site.branding?.tagline ?? undefined,
      };
    case 'search':
      return {
        title: t.search,
        robots: { index: false, follow: true },
      };
    case 'page':
      return pageMetadata(result.page, result.snap, result.route, result.post);
    case 'custom-archive':
      return {
        title:
          result.contentType.pluralLabel ||
          result.contentType.singularLabel ||
          result.contentType.key,
      };
    case 'custom-entry':
      return {
        title: result.entry.metaTitle || result.entry.title,
        description: result.entry.metaDescription || result.entry.excerpt,
        ...(result.entry.noindex ? { robots: { index: false, follow: false } } : {}),
      };
    case 'taxonomy-term':
      return {
        title: result.term.name,
        description: result.term.description,
      };
  }
}

export default async function Page({ params, searchParams }: Props) {
  const { path = [] } = await params;
  const result = await resolve(path);
  const { snap } = result;
  const defaultLocale = snap.site.defaultLocale ?? 'fa';
  const t = getDict(snap.locale);

  if (result.kind === 'holding') {
    return null;
  }

  if (result.kind === 'blog') {
    const sp = (await searchParams) ?? {};
    const rawCat = Array.isArray(sp.category) ? sp.category[0] : sp.category;
    const initialCategory = typeof rawCat === 'string' ? rawCat : undefined;
    return (
      <BlogIndex
        posts={snap.posts}
        categories={snap.categories}
        locale={snap.locale}
        defaultLocale={defaultLocale}
        initialCategory={initialCategory}
      />
    );
  }

  if (result.kind === 'search') {
    const sp = (await searchParams) ?? {};
    const rawQ = Array.isArray(sp.q) ? sp.q[0] : sp.q;
    const query = typeof rawQ === 'string' ? rawQ : '';
    const trimmed = query.trim();
    const [cmsPosts, customGroups] = trimmed
      ? await Promise.all([
          !snap.demo ? searchContent(trimmed, snap) : Promise.resolve([]),
          Promise.all(
            snap.contentTypes
              .filter((ct) => ct.hasArchive !== false)
              .slice(0, 6)
              .map(async (contentType) => ({
                contentType,
                entries: await getContentEntries(contentType, snap),
              })),
          ),
        ])
      : [[], []];
    const results = trimmed
      ? filterSearchItems(buildSearchIndex(snap, cmsPosts, customGroups), trimmed, 24)
      : [];
    return (
      <SearchView
        query={query}
        results={results}
        locale={snap.locale}
        defaultLocale={defaultLocale}
      />
    );
  }

  if (result.kind === 'custom-archive') {
    return (
      <CustomContentArchive
        contentType={result.contentType}
        entries={result.entries}
        locale={snap.locale}
        defaultLocale={defaultLocale}
      />
    );
  }

  if (result.kind === 'custom-entry') {
    const comments = await getApprovedComments('content-entries', result.entry.id, snap);
    return (
      <CustomContentEntryView
        contentType={result.contentType}
        entry={result.entry}
        comments={comments}
        site={snap.site}
        locale={snap.locale}
        defaultLocale={defaultLocale}
      />
    );
  }

  if (result.kind === 'taxonomy-term') {
    return (
      <TaxonomyTermArchive
        taxonomy={result.taxonomy}
        term={result.term}
        entries={result.entries}
        contentTypes={snap.contentTypes}
        locale={snap.locale}
        defaultLocale={defaultLocale}
      />
    );
  }

  const { page, route, slot, post } = result;
  const comments = post ? await getApprovedComments('posts', page.id, snap) : [];

  return (
    <>
      {!snap.preview && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData(page, snap, route)).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <Hero page={page} snap={snap} home={slot === 'home'} />
      {slot === 'pricing' && (
        <Suspense fallback={<SectionLoading />}>
          <PublishedPricing snap={snap} />
        </Suspense>
      )}
      {slot === 'demo' && !page.layout?.some((b) => b.blockType === 'formBlock') && (
        <section className="page-shell pb-20">
          <div className="mx-auto max-w-3xl">
            <LeadSection snap={snap} />
          </div>
        </section>
      )}
      {page.content && (
        <div className="page-shell max-w-3xl py-12">
          {post && (
            <div className="mb-8">
              <Button asChild variant="ghost" size="sm" className="px-0 hover:bg-transparent">
                <Link href={localePath('/blog', snap.locale, defaultLocale)}>
                  <ArrowLeft
                    size={15}
                    strokeWidth={1.5}
                    className="rtl:rotate-180"
                    aria-hidden="true"
                  />
                  {t.backToBlog}
                </Link>
              </Button>
            </div>
          )}
          <RichText data={page.content} site={snap.site} locale={snap.locale} />
        </div>
      )}
      <Blocks blocks={page.layout} snap={snap} />
      {post && <CommentsSection comments={comments} site={snap.site} locale={snap.locale} />}
    </>
  );
}
