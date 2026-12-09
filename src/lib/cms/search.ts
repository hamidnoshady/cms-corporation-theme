import type {
  Block,
  ContentEntryDoc,
  ContentTypeDef,
  Locale,
  PageDoc,
  RichNode,
  RichText,
  Snapshot,
} from './types';
import { localePath, pagePath, SLOT_PATHS } from './urls';

export type SearchItemKind = 'page' | 'post' | 'entry';

export type SearchItem = {
  id: string;
  kind: SearchItemKind;
  title: string;
  description?: string;
  href: string;
  section?: string;
  publishedAt?: string;
  slug?: string;
  keywords?: string;
};

/** Normalize Persian/Arabic characters and Latin case for tolerant search matching. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064A\u0649]/g, '\u06CC') // Arabic Yeh -> Persian Yeh
    .replace(/\u0643/g, '\u06A9') // Arabic Kaf -> Persian Kaf
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip Arabic diacritics
    .replace(/\u200C/g, ' ') // ZWNJ -> space for forgiving word matching
    .replace(/\s+/g, ' ')
    .trim();
}

function extractNodeText(node: RichNode | undefined, acc: string[]): void {
  if (!node) return;
  if (typeof node.text === 'string' && node.text.trim()) acc.push(node.text.trim());
  if (Array.isArray(node.children)) {
    for (const child of node.children) extractNodeText(child, acc);
  }
}

export function extractRichText(data: RichText | string | undefined): string {
  if (!data) return '';
  if (typeof data === 'string') return data;
  const parts: string[] = [];
  extractNodeText(data.root, parts);
  return parts.join(' ');
}

function extractBlockText(blocks: Block[] | undefined): string {
  if (!Array.isArray(blocks)) return '';
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.heading) parts.push(block.heading);
    if (block.intro) parts.push(block.intro);
    if (block.richText) parts.push(extractRichText(block.richText));
    if (Array.isArray(block.columns)) {
      for (const col of block.columns) {
        if (col.richText) parts.push(extractRichText(col.richText));
      }
    }
    if (Array.isArray(block.items)) {
      for (const item of block.items) {
        if (item.title) parts.push(item.title);
        if (item.description) parts.push(item.description);
        if (item.question) parts.push(item.question);
        if (item.answer) parts.push(item.answer);
      }
    }
    if (Array.isArray(block.plans)) {
      for (const plan of block.plans) {
        if (plan.name) parts.push(plan.name);
        if (plan.period) parts.push(plan.period);
      }
    }
  }
  return parts.join(' ');
}

function entryHref(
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

/** Build a deduplicated, localized search corpus from the current snapshot and optional extra docs. */
export function buildSearchIndex(
  snap: Snapshot,
  extraPosts: PageDoc[] = [],
  extraEntries: { contentType: ContentTypeDef; entries: ContentEntryDoc[] }[] = [],
): SearchItem[] {
  const { site, locale } = snap;
  const defaultLocale = site.defaultLocale ?? 'fa';
  const byHref = new Map<string, SearchItem>();

  for (const [slotKey, doc] of Object.entries(snap.pages)) {
    if (!doc || !doc.title) continue;
    const baseRoute =
      slotKey in SLOT_PATHS
        ? SLOT_PATHS[slotKey as keyof typeof SLOT_PATHS]
        : pagePath(doc.id, doc.slug, site);
    const href = localePath(baseRoute, locale, defaultLocale);
    if (byHref.has(href)) continue;
    const keywords = [
      extractRichText(doc.hero?.richText),
      extractRichText(doc.content),
      extractBlockText(doc.layout),
    ]
      .filter(Boolean)
      .join(' ');
    byHref.set(href, {
      id: `page:${doc.id || slotKey}`,
      kind: 'page',
      title: doc.title,
      description: doc.meta?.description,
      href,
      slug: doc.slug || slotKey,
      keywords,
    });
  }

  for (const post of [...extraPosts, ...snap.posts]) {
    if (!post || !post.title || !post.slug) continue;
    const href = localePath(`/posts/${encodeURIComponent(post.slug)}`, locale, defaultLocale);
    if (byHref.has(href)) continue;
    const categoryText = (post.categories ?? [])
      .map((c) => (typeof c === 'object' ? (c.title ?? c.name ?? '') : ''))
      .filter(Boolean)
      .join(' ');
    const keywords = [
      categoryText,
      extractRichText(post.hero?.richText),
      extractRichText(post.content),
    ]
      .filter(Boolean)
      .join(' ');
    byHref.set(href, {
      id: `post:${post.id || post.slug}`,
      kind: 'post',
      title: post.title,
      description: post.meta?.description,
      href,
      publishedAt: post.publishedAt,
      slug: post.slug,
      keywords,
    });
  }

  for (const group of extraEntries) {
    for (const entry of group.entries) {
      if (!entry || !entry.title || !entry.slug) continue;
      const href = entryHref(group.contentType, entry, locale, defaultLocale);
      if (byHref.has(href)) continue;
      const keywords = [
        group.contentType.pluralLabel ?? group.contentType.singularLabel ?? '',
        entry.excerpt ?? '',
        extractRichText(entry.body),
      ]
        .filter(Boolean)
        .join(' ');
      byHref.set(href, {
        id: `entry:${entry.id || entry.slug}`,
        kind: 'entry',
        title: entry.title,
        description: entry.excerpt,
        href,
        section: group.contentType.singularLabel || group.contentType.pluralLabel,
        publishedAt: entry.publishedAt,
        slug: entry.slug,
        keywords,
      });
    }
  }

  return Array.from(byHref.values());
}

/** Score and rank search items against a user query. Returns top matches without keywords payload. */
export function filterSearchItems(
  items: SearchItem[],
  rawQuery: string,
  limit = 10,
): Omit<SearchItem, 'keywords'>[] {
  const query = normalizeSearchText(rawQuery);
  if (!query) return [];
  const tokens = query.split(' ').filter(Boolean);
  if (!tokens.length) return [];

  const scored: { item: SearchItem; score: number }[] = [];

  for (const item of items) {
    const title = normalizeSearchText(item.title);
    const slug = normalizeSearchText((item.slug ?? '').replace(/[-_/]+/g, ' '));
    const description = normalizeSearchText(item.description ?? '');
    const keywords = normalizeSearchText(item.keywords ?? '');
    const haystack = `${title} ${slug} ${description} ${keywords}`;

    let score = 0;
    let matchedTokens = 0;

    if (title === query) score += 120;
    else if (title.startsWith(query)) score += 90;
    else if (title.includes(query)) score += 70;
    else if (slug && slug === query) score += 65;
    else if (slug && slug.includes(query)) score += 48;
    else if (description.includes(query)) score += 45;
    else if (keywords.includes(query)) score += 25;

    for (const token of tokens) {
      if (title.includes(token)) {
        score += 24;
        matchedTokens++;
      } else if (slug && slug.includes(token)) {
        score += 18;
        matchedTokens++;
      } else if (description.includes(token)) {
        score += 12;
        matchedTokens++;
      } else if (haystack.includes(token)) {
        score += 6;
        matchedTokens++;
      }
    }

    if (score > 0 && matchedTokens === tokens.length) {
      if (item.kind === 'page') score += 2;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, Math.max(1, Math.min(20, limit))).map(({ item }) => ({
    id: item.id,
    kind: item.kind,
    title: item.title,
    description: item.description,
    href: item.href,
    section: item.section,
    publishedAt: item.publishedAt,
  }));
}

/** Pick concise default quick-navigation suggestions when search input is empty. */
export function buildQuickSuggestions(
  items: SearchItem[],
  limit = 6,
): Omit<SearchItem, 'keywords'>[] {
  const pages = items.filter((i) => i.kind === 'page').slice(0, 4);
  const posts = items.filter((i) => i.kind !== 'page').slice(0, Math.max(0, limit - pages.length));
  return [...pages, ...posts].slice(0, limit).map((item) => ({
    id: item.id,
    kind: item.kind,
    title: item.title,
    description: item.description,
    href: item.href,
    section: item.section,
    publishedAt: item.publishedAt,
  }));
}
