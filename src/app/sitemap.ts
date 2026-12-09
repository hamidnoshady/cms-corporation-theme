import type { MetadataRoute } from 'next';
import {
  getSite,
  isSiteSuspended,
  listPublishedCustomEntries,
  listPublishedPages,
} from '@/lib/cms/source';
import { showcaseEnabled, siteOrigin } from '@/lib/cms/client';
import { localePath, pagePath } from '@/lib/cms/urls';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (showcaseEnabled()) return [];
  const site = await getSite();
  if (isSiteSuspended(site)) return [];

  const origin = siteOrigin();
  const entries: { id: string; locale: string; url: string; modified?: Date }[] = [];

  for (const locale of site.availableLocales ?? [site.defaultLocale ?? 'fa']) {
    for (const collection of ['pages', 'posts'] as const) {
      const docs = await listPublishedPages(locale, collection);
      if (collection === 'posts' && docs.length > 0) {
        entries.push({
          id: 'index:blog',
          locale,
          url: new URL(localePath('/blog', locale, site.defaultLocale), origin).toString(),
        });
      }
      for (const page of docs) {
        const route =
          collection === 'posts'
            ? `/posts/${encodeURIComponent(page.slug)}`
            : pagePath(page.id, page.slug, site);
        entries.push({
          id: `${collection}:${page.id}`,
          locale,
          url: new URL(localePath(route, locale, site.defaultLocale), origin).toString(),
          modified:
            page.updatedAt && Number.isFinite(Date.parse(page.updatedAt))
              ? new Date(page.updatedAt)
              : undefined,
        });
      }
    }

    const custom = await listPublishedCustomEntries(locale);
    for (const ct of custom.types) {
      if (!ct.hasArchive) continue;
      const archive = ct.archiveSlug || ct.key;
      entries.push({
        id: `archive:${ct.id}`,
        locale,
        url: new URL(
          localePath(`/${encodeURIComponent(archive)}`, locale, site.defaultLocale),
          origin,
        ).toString(),
      });
    }
    for (const entry of custom.entries) {
      const ct =
        typeof entry.contentType === 'object'
          ? entry.contentType
          : custom.types.find((t) => t.id === entry.contentType);
      const archive = ct?.archiveSlug || ct?.key;
      const route = archive
        ? `/${encodeURIComponent(archive)}/${encodeURIComponent(entry.slug)}`
        : `/${encodeURIComponent(entry.slug)}`;
      entries.push({
        id: `entry:${entry.id}`,
        locale,
        url: new URL(localePath(route, locale, site.defaultLocale), origin).toString(),
        modified:
          entry.updatedAt && Number.isFinite(Date.parse(entry.updatedAt))
            ? new Date(entry.updatedAt)
            : undefined,
      });
    }
  }

  return entries
    .filter((e, index) => entries.findIndex((x) => x.url === e.url) === index)
    .map((entry) => ({
      url: entry.url,
      lastModified: entry.modified,
      alternates: {
        languages: Object.fromEntries(
          entries
            .filter((other) => other.id === entry.id)
            .map((other) => [other.locale, other.url]),
        ),
      },
    }));
}
