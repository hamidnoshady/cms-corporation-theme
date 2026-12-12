import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import {
  cmsConfigurationError,
  cmsEnabled,
  cmsFailureError,
  cmsGet,
  CmsError,
  demoEnabled,
  published,
  showcaseEnabled,
} from './client';
import { demoComments, demoContentEntries, demoSnapshot } from '../demo/content';
import { isPreviewRequest } from '../security/preview';
import { isLocale, SLOT_PATHS } from './urls';
import { findMenuForLocation, resolveMenuTree } from './menus';
import { matchRedirect } from './redirects';
import {
  PAGE_SLOTS,
  type Block,
  type CategoryDoc,
  type CommentDoc,
  type ContentEntryDoc,
  type ContentTypeDef,
  type FormDoc,
  type LinkData,
  type Locale,
  type Media,
  type MenuDoc,
  type PageDoc,
  type RedirectDoc,
  type SearchResultDoc,
  type SiteDescriptor,
  type SlotKey,
  type Snapshot,
  type TaxonomyDef,
  type TaxonomyTermDoc,
} from './types';

export { siteOrigin } from './client';

type Docs<T> = { docs?: T[]; hasNextPage?: boolean; totalDocs?: number };

export function belongsToSite(
  doc: { site?: string | { id: string } },
  site: SiteDescriptor,
): boolean {
  const mine = process.env.ESHOBE_SITE_ID ?? site.id;
  const owner = typeof doc.site === 'string' ? doc.site : doc.site?.id;
  // Site keys enforce this upstream; explicit mismatch is also rejected here.
  return !owner || (!!mine && owner === mine);
}

export function isSiteSuspended(site: SiteDescriptor): boolean {
  return site.status === 'suspended' || site.status === 'archived';
}

export const getSite = cache(async (): Promise<SiteDescriptor> => {
  if (!cmsEnabled()) {
    // No credentials: local sample mode only. Anything else fails closed with a
    // diagnosable configuration error instead of rendering demo content.
    if (!demoEnabled()) throw cmsConfigurationError();
    return demoSnapshot('fa').site;
  }
  const site = await cmsGet<SiteDescriptor>('/api/site');
  if (site.contractVersion !== 1) throw cmsFailureError('contract_mismatch', '/api/site');
  if (process.env.ESHOBE_SITE_ID && site.id && site.id !== process.env.ESHOBE_SITE_ID)
    throw cmsFailureError('site_mismatch', '/api/site');
  return site;
});

async function optional<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (err) {
    if (err instanceof CmsError && [403, 404].includes(err.status)) return null;
    throw err;
  }
}

function usable(doc: PageDoc | null, site: SiteDescriptor, preview: boolean): doc is PageDoc {
  return (
    !!doc &&
    !!doc.title &&
    !!doc.slug &&
    belongsToSite(doc, site) &&
    (preview || doc._status === 'published')
  );
}

async function hydrateBlock(
  block: Block,
  locale: Locale,
  site: SiteDescriptor,
  preview: boolean,
): Promise<Block> {
  if (block.blockType === 'formBlock' && typeof block.form === 'string') {
    const form = await optional(
      cmsGet<FormDoc>(
        `/api/forms/${encodeURIComponent(block.form)}`,
        { locale, fallbackLocale: 'false', depth: 1 },
        preview,
      ),
    );
    return { ...block, form: form && belongsToSite(form, site) ? form : undefined };
  }
  if (block.blockType === 'archive') {
    const categoryIds = (block.categories ?? [])
      .map((c) => (typeof c === 'string' ? c : c.id))
      .filter(Boolean);
    const docs =
      block.populateBy === 'selection'
        ? (
            await Promise.all(
              (block.selectedDocs ?? [])
                .slice(0, 24)
                .map(async (ref) =>
                  typeof ref.value === 'object'
                    ? ref.value
                    : typeof ref.value === 'string'
                      ? optional(
                          cmsGet<PageDoc>(
                            `/api/posts/${encodeURIComponent(ref.value)}`,
                            { locale, fallbackLocale: 'false', depth: 1 },
                            preview,
                          ),
                        )
                      : null,
                ),
            )
          ).filter((p): p is PageDoc => usable(p, site, preview))
        : (
            (
              await optional(
                cmsGet<Docs<PageDoc>>(
                  '/api/posts',
                  {
                    locale,
                    fallbackLocale: 'false',
                    ...(preview ? { draft: true } : published),
                    ...(categoryIds.length
                      ? { 'where[categories][in]': categoryIds.join(',') }
                      : {}),
                    depth: 1,
                    limit: Math.max(1, Math.min(24, block.limit ?? 6)),
                    sort: '-publishedAt',
                  },
                  preview,
                ),
              )
            )?.docs ?? []
          ).filter((p) => usable(p, site, preview));
    return { ...block, selectedDocs: docs.map((value) => ({ relationTo: 'posts', value })) };
  }
  return block;
}

async function hydratePage(
  doc: PageDoc | null,
  site: SiteDescriptor,
  locale: Locale,
  preview: boolean,
): Promise<PageDoc | null> {
  if (!usable(doc, site, preview)) return null;
  const layout = await Promise.all(
    (doc.layout ?? []).slice(0, 100).map((block) => hydrateBlock(block, locale, site, preview)),
  );
  return { ...doc, layout };
}

async function loadMenuByLocation(
  site: SiteDescriptor,
  location: 'header' | 'footer',
  locale: Locale,
  preview: boolean,
) {
  const summary = findMenuForLocation(site, location);
  if (!summary?.slug) return [];
  const res = await optional(
    cmsGet<Docs<MenuDoc>>(
      '/api/menus',
      {
        'where[and][0][slug][equals]': summary.slug,
        'where[and][1][isActive][equals]': 'true',
        locale,
        fallbackLocale: 'false',
        depth: 1,
        limit: 1,
      },
      preview,
      { staleOnError: !preview },
    ),
  );
  const menu = res?.docs?.[0];
  if (!menu || !belongsToSite(menu, site)) return [];
  return resolveMenuTree(menu, site, locale);
}

const SLOT_BINDING_ALIASES: Partial<Record<SlotKey, string[]>> = {
  home: ['homePage'],
  about: ['aboutPage'],
  demo: ['contact', 'contactPage'],
};

export const loadSnapshot = cache(async (preferredLocale?: Locale): Promise<Snapshot> => {
  const site = await getSite();
  const requested = preferredLocale ?? (await headers()).get('x-apex-locale');
  const locale = isLocale(requested) ? requested : (site.defaultLocale ?? 'fa');
  if (!(site.availableLocales ?? [site.defaultLocale ?? 'fa']).includes(locale)) notFound();
  if (!cmsEnabled()) return demoSnapshot(locale);
  const preview = await isPreviewRequest();
  const showcase = showcaseEnabled();
  const cacheOpt = { staleOnError: !preview };

  if (isSiteSuspended(site)) {
    return {
      site,
      locale,
      preview,
      demo: false,
      showcase,
      pages: {},
      header: [],
      footer: [],
      headerMenu: [],
      footerMenu: [],
      categories: [],
      posts: [],
      contentTypes: [],
      taxonomies: [],
      form: null,
      productMedia: null,
    };
  }

  const bindings = site.themeRuntime?.bindings ?? {};
  const resolveSlotBinding = (slot: SlotKey) => {
    if (bindings[slot]?.id) return bindings[slot];
    for (const alias of SLOT_BINDING_ALIASES[slot] ?? []) {
      if (bindings[alias]?.id) return bindings[alias];
    }
    return null;
  };

  const page = async (slot: SlotKey) => {
    const ref = resolveSlotBinding(slot);
    let doc: PageDoc | null;
    if (ref?.id) {
      if (ref.type !== 'page') return null;
      doc = await optional(
        cmsGet<PageDoc>(
          `/api/pages/${encodeURIComponent(ref.id)}`,
          { locale, fallbackLocale: 'false', depth: 2, draft: preview },
          preview,
          cacheOpt,
        ),
      );
    } else {
      const result = await optional(
        cmsGet<Docs<PageDoc>>(
          '/api/pages',
          {
            locale,
            fallbackLocale: 'false',
            ...(preview ? { draft: true } : published),
            'where[slug][equals]': slot,
            depth: 2,
            limit: 1,
          },
          preview,
          cacheOpt,
        ),
      );
      doc = result?.docs?.[0] ?? null;
    }
    return hydratePage(doc, site, locale, preview);
  };

  const [
    pages,
    header,
    footer,
    headerMenu,
    footerMenu,
    form,
    media,
    categoriesRes,
    postsRes,
    contentTypesRes,
    taxonomiesRes,
  ] = await Promise.all([
    Promise.all(PAGE_SLOTS.map(page)),
    optional(
      cmsGet<{ navItems?: { link: LinkData }[] }>(
        '/api/globals/header',
        { locale, fallbackLocale: 'false', depth: 1 },
        preview,
        cacheOpt,
      ),
    ),
    optional(
      cmsGet<{ navItems?: { link: LinkData }[] }>(
        '/api/globals/footer',
        { locale, fallbackLocale: 'false', depth: 1 },
        preview,
        cacheOpt,
      ),
    ),
    loadMenuByLocation(site, 'header', locale, preview),
    loadMenuByLocation(site, 'footer', locale, preview),
    bindings.demoForm?.id && bindings.demoForm.type === 'form'
      ? optional(
          cmsGet<FormDoc>(
            `/api/forms/${encodeURIComponent(bindings.demoForm.id)}`,
            { locale, fallbackLocale: 'false', depth: 1 },
            preview,
            cacheOpt,
          ),
        )
      : null,
    bindings.productMedia?.id && bindings.productMedia.type === 'media'
      ? optional(
          cmsGet<Media>(
            `/api/media/${encodeURIComponent(bindings.productMedia.id)}`,
            { locale, depth: 0 },
            preview,
            cacheOpt,
          ),
        )
      : null,
    optional(
      cmsGet<Docs<CategoryDoc>>(
        '/api/categories',
        { locale, fallbackLocale: 'false', depth: 1, limit: 50 },
        preview,
        cacheOpt,
      ),
    ),
    optional(
      cmsGet<Docs<PageDoc>>(
        '/api/posts',
        {
          locale,
          fallbackLocale: 'false',
          ...(preview ? { draft: true } : published),
          depth: 1,
          limit: 12,
          sort: '-publishedAt',
        },
        preview,
        cacheOpt,
      ),
    ),
    optional(
      cmsGet<Docs<ContentTypeDef>>(
        '/api/content-type-definitions',
        { locale, fallbackLocale: 'false', depth: 1, limit: 24 },
        preview,
        cacheOpt,
      ),
    ),
    optional(
      cmsGet<Docs<TaxonomyDef>>(
        '/api/taxonomy-definitions',
        { locale, fallbackLocale: 'false', depth: 0, limit: 24 },
        preview,
        cacheOpt,
      ),
    ),
  ]);

  return {
    site,
    locale,
    preview,
    demo: false,
    showcase,
    pages: Object.fromEntries(PAGE_SLOTS.map((key, i) => [key, pages[i]])),
    header: header?.navItems ?? [],
    footer: footer?.navItems ?? [],
    headerMenu,
    footerMenu,
    categories: (categoriesRes?.docs ?? []).filter((c) => belongsToSite(c, site)),
    posts: (postsRes?.docs ?? []).filter((p) => usable(p, site, preview)),
    contentTypes: (contentTypesRes?.docs ?? []).filter((ct) => belongsToSite(ct, site)),
    taxonomies: (taxonomiesRes?.docs ?? []).filter((tx) => belongsToSite(tx, site)),
    form: form && belongsToSite(form, site) ? form : null,
    productMedia: media,
  };
});

export async function getPageBySlug(
  slug: string,
  snap: Snapshot,
  collection: 'pages' | 'posts' = 'pages',
) {
  if (snap.demo) {
    if (collection === 'posts') {
      return snap.posts.find((p) => p.slug === slug) ?? null;
    }
    return Object.values(snap.pages).find((p) => p?.slug === slug) ?? null;
  }
  const result = await optional(
    cmsGet<Docs<PageDoc>>(
      `/api/${collection}`,
      {
        locale: snap.locale,
        fallbackLocale: 'false',
        ...(snap.preview ? { draft: true } : published),
        'where[slug][equals]': slug,
        limit: 1,
        depth: 2,
      },
      snap.preview,
    ),
  );
  return hydratePage(result?.docs?.[0] ?? null, snap.site, snap.locale, snap.preview);
}

export async function getApprovedComments(
  targetCollection: 'posts' | 'pages' | 'content-entries',
  targetId: string,
  snap: Snapshot,
): Promise<CommentDoc[]> {
  if (snap.demo) {
    return demoComments(snap.locale).filter(
      (c) =>
        c.status === 'approved' &&
        c.targetCollection === targetCollection &&
        (c.targetPost === targetId || c.targetPage === targetId || c.targetEntry === targetId),
    );
  }
  const targetField =
    targetCollection === 'posts'
      ? 'targetPost'
      : targetCollection === 'pages'
        ? 'targetPage'
        : 'targetEntry';
  const res = await optional(
    cmsGet<Docs<CommentDoc>>(
      '/api/comments',
      {
        'where[and][0][targetCollection][equals]': targetCollection,
        [`where[and][1][${targetField}][equals]`]: targetId,
        'where[and][2][status][equals]': 'approved',
        sort: '-submittedAt',
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 0,
        limit: 50,
      },
      snap.preview,
    ),
  );
  return (res?.docs ?? []).filter((c) => c.status === 'approved' && belongsToSite(c, snap.site));
}

export async function searchContent(query: string, snap: Snapshot): Promise<PageDoc[]> {
  const q = query.trim();
  if (!q) return [];
  if (snap.demo) {
    const needle = q.toLowerCase();
    return snap.posts.filter(
      (p) =>
        p.title?.toLowerCase().includes(needle) ||
        p.meta?.description?.toLowerCase().includes(needle),
    );
  }
  const res = await optional(
    cmsGet<Docs<SearchResultDoc>>(
      '/api/search',
      {
        'where[or][0][title][like]': q,
        limit: 12,
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 1,
      },
      snap.preview,
    ),
  );
  const docs = res?.docs ?? [];
  const resolved = await Promise.all(
    docs.slice(0, 12).map(async (item) => {
      const value = item.doc?.value;
      if (value && typeof value === 'object') return value;
      if (typeof value === 'string' && item.doc?.relationTo === 'posts') {
        return optional(
          cmsGet<PageDoc>(
            `/api/posts/${encodeURIComponent(value)}`,
            { locale: snap.locale, fallbackLocale: 'false', depth: 1 },
            snap.preview,
          ),
        );
      }
      return null;
    }),
  );
  return resolved.filter((p): p is PageDoc => usable(p, snap.site, snap.preview));
}

export async function resolveRedirect(
  pathname: string,
  search: string,
  snap: Snapshot,
): Promise<string | null> {
  if (snap.demo || snap.preview) return null;
  const res = await optional(
    cmsGet<Docs<RedirectDoc>>(
      '/api/redirects',
      {
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 1,
        limit: 100,
      },
      false,
    ),
  );
  const rules = (res?.docs ?? []).filter((r) => belongsToSite(r, snap.site));
  return matchRedirect(pathname, search, rules, snap.site, snap.locale);
}

export function findContentTypeByArchive(
  archiveSlug: string,
  snap: Snapshot,
): ContentTypeDef | null {
  return (
    snap.contentTypes.find(
      (ct) => (ct.archiveSlug || ct.key) === archiveSlug || ct.key === archiveSlug,
    ) ?? null
  );
}

export function findTaxonomyByArchive(archiveSlug: string, snap: Snapshot): TaxonomyDef | null {
  return (
    snap.taxonomies.find(
      (tx) => (tx.archiveSlug || tx.key) === archiveSlug || tx.key === archiveSlug,
    ) ?? null
  );
}

export async function getContentEntries(
  contentType: ContentTypeDef,
  snap: Snapshot,
): Promise<ContentEntryDoc[]> {
  if (snap.demo) {
    return demoContentEntries(snap.locale).filter(
      (e) =>
        e.status === 'published' &&
        (e.contentType === contentType.id ||
          (typeof e.contentType === 'object' && e.contentType?.key === contentType.key)),
    );
  }
  const res = await optional(
    cmsGet<Docs<ContentEntryDoc>>(
      '/api/content-entries',
      {
        'where[and][0][contentType][equals]': contentType.id,
        ...(snap.preview ? {} : { 'where[and][1][status][equals]': 'published' }),
        sort: '-publishedAt',
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 2,
        limit: 24,
      },
      snap.preview,
    ),
  );
  return (res?.docs ?? []).filter(
    (e) => belongsToSite(e, snap.site) && (snap.preview || e.status === 'published'),
  );
}

export async function getContentEntryBySlug(
  contentType: ContentTypeDef,
  slug: string,
  snap: Snapshot,
): Promise<ContentEntryDoc | null> {
  if (snap.demo) {
    const entries = await getContentEntries(contentType, snap);
    return entries.find((e) => e.slug === slug || e.id === slug) ?? null;
  }
  const res = await optional(
    cmsGet<Docs<ContentEntryDoc>>(
      '/api/content-entries',
      {
        'where[and][0][contentType][equals]': contentType.id,
        'where[and][1][slug][equals]': slug,
        ...(snap.preview ? {} : { 'where[and][2][status][equals]': 'published' }),
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 2,
        limit: 1,
      },
      snap.preview,
    ),
  );
  const entry = res?.docs?.[0] ?? null;
  if (!entry || !belongsToSite(entry, snap.site)) return null;
  if (!snap.preview && entry.status !== 'published') return null;
  return entry;
}

export async function getTaxonomyTermAndEntries(
  taxonomy: TaxonomyDef,
  termSlug: string,
  snap: Snapshot,
): Promise<{ term: TaxonomyTermDoc; entries: ContentEntryDoc[] } | null> {
  if (snap.demo) return null;
  const termRes = await optional(
    cmsGet<Docs<TaxonomyTermDoc>>(
      '/api/taxonomy-terms',
      {
        'where[and][0][taxonomy][equals]': taxonomy.id,
        'where[and][1][slug][equals]': termSlug,
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 1,
        limit: 1,
      },
      snap.preview,
    ),
  );
  const term = termRes?.docs?.[0];
  if (!term || !belongsToSite(term, snap.site)) return null;

  const relRes = await optional(
    cmsGet<Docs<{ entry?: string | ContentEntryDoc }>>(
      '/api/entry-term-relations',
      {
        'where[term][equals]': term.id,
        locale: snap.locale,
        fallbackLocale: 'false',
        depth: 2,
        limit: 50,
      },
      snap.preview,
    ),
  );
  const entries = (relRes?.docs ?? [])
    .map((r) => (typeof r.entry === 'object' ? r.entry : null))
    .filter(
      (e): e is ContentEntryDoc =>
        !!e && belongsToSite(e, snap.site) && (snap.preview || e.status === 'published'),
    );
  return { term, entries };
}

export async function listPublishedPages(locale: Locale, collection: 'pages' | 'posts' = 'pages') {
  if (!cmsEnabled()) {
    if (!demoEnabled()) return [];
    const demo = demoSnapshot(locale);
    return collection === 'pages'
      ? Object.values(demo.pages).filter((p): p is PageDoc => !!p)
      : demo.posts;
  }
  const site = await getSite();
  if (isSiteSuspended(site)) return [];
  const docs: PageDoc[] = [];
  for (let page = 1; page <= 10; page++) {
    const result = await optional(
      cmsGet<Docs<PageDoc>>(`/api/${collection}`, {
        ...published,
        locale,
        fallbackLocale: 'false',
        depth: 0,
        limit: 100,
        page,
      }),
    );
    if (!result) break;
    docs.push(...(result.docs ?? []).filter((p) => usable(p, site, false)));
    if (!result.hasNextPage) break;
  }
  return docs;
}

export async function listPublishedCustomEntries(
  locale: Locale,
): Promise<{ types: ContentTypeDef[]; entries: ContentEntryDoc[] }> {
  if (!cmsEnabled()) {
    if (!demoEnabled()) return { types: [], entries: [] };
    return { types: demoSnapshot(locale).contentTypes, entries: demoContentEntries(locale) };
  }
  const site = await getSite();
  if (isSiteSuspended(site)) return { types: [], entries: [] };
  const [typesRes, entriesRes] = await Promise.all([
    optional(
      cmsGet<Docs<ContentTypeDef>>('/api/content-type-definitions', {
        locale,
        fallbackLocale: 'false',
        depth: 0,
        limit: 50,
      }),
    ),
    optional(
      cmsGet<Docs<ContentEntryDoc>>('/api/content-entries', {
        'where[status][equals]': 'published',
        locale,
        fallbackLocale: 'false',
        depth: 1,
        limit: 100,
      }),
    ),
  ]);
  return {
    types: (typesRes?.docs ?? []).filter((t) => belongsToSite(t, site)),
    entries: (entriesRes?.docs ?? []).filter(
      (e) => belongsToSite(e, site) && e.status === 'published' && !e.noindex,
    ),
  };
}

export function slotForPath(path: string): SlotKey | undefined {
  return PAGE_SLOTS.find((key) => SLOT_PATHS[key] === path);
}
