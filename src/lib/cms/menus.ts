import type {
  Locale,
  MenuDoc,
  MenuItemDoc,
  MenuSummary,
  NavTreeItem,
  SiteDescriptor,
} from './types';
import { actionEvent, localePath, pagePath, safeHref } from './urls';

/**
 * Finds the best active menu summary for a requested location (`header`, `footer`, etc.)
 * from `GET /api/site` descriptor discovery metadata (`site.menus.items`).
 */
export function findMenuForLocation(
  site: SiteDescriptor,
  location: 'header' | 'footer' | string,
): MenuSummary | null {
  const items = site.menus?.items ?? [];
  return (
    items.find(
      (menu) =>
        menu.location === location ||
        (Array.isArray(menu.locations) && menu.locations.includes(location)),
    ) ?? null
  );
}

function resolveMenuItemHref(
  item: MenuItemDoc,
  site: SiteDescriptor,
  locale: Locale,
): string | null {
  if (item.reference?.value) {
    const ref = item.reference.value;
    const rel = item.reference.relationTo ?? 'pages';
    if (typeof ref === 'string') {
      // Only allow raw ID if it matches a known slot binding.
      const boundPath = pagePath(ref, undefined, site);
      const isBound = Object.values(site.themeRuntime?.bindings ?? {}).some((b) => b?.id === ref);
      return isBound ? localePath(boundPath, locale, site.defaultLocale) : null;
    }
    // Never render unpublished targets.
    if (ref._status && ref._status !== 'published') return null;
    if (ref.status && ref.status !== 'published') return null;

    if (rel === 'pages') {
      const target = pagePath(ref.id, ref.slug, site);
      return localePath(target, locale, site.defaultLocale);
    }
    if (rel === 'posts' && ref.slug) {
      return localePath(`/posts/${encodeURIComponent(ref.slug)}`, locale, site.defaultLocale);
    }
    if (rel === 'categories' && ref.slug) {
      return localePath(
        `/blog?category=${encodeURIComponent(ref.slug)}`,
        locale,
        site.defaultLocale,
      );
    }
    if (rel === 'content-entries' && ref.slug) {
      const ct = typeof ref.contentType === 'object' ? ref.contentType : undefined;
      const archive = ct?.archiveSlug || ct?.key;
      const path = archive
        ? `/${encodeURIComponent(archive)}/${encodeURIComponent(ref.slug)}`
        : `/${encodeURIComponent(ref.slug)}`;
      return localePath(path, locale, site.defaultLocale);
    }
    if (rel === 'taxonomy-terms' && ref.slug) {
      const tax = typeof ref.taxonomy === 'object' ? ref.taxonomy : undefined;
      const archive = tax?.archiveSlug || tax?.key;
      if (!archive) return null;
      return localePath(
        `/${encodeURIComponent(archive)}/${encodeURIComponent(ref.slug)}`,
        locale,
        site.defaultLocale,
      );
    }
    return null;
  }

  const safe = safeHref(item.url);
  return safe ? localePath(safe, locale, site.defaultLocale) : null;
}

/**
 * Resolves a CMS `menus` document into a sorted hierarchical navigation tree.
 * Enforces active menu check, published-only items, parentKey nesting, and menuOrder sorting.
 */
export function resolveMenuTree(
  menu: MenuDoc | null | undefined,
  site: SiteDescriptor,
  locale: Locale,
): NavTreeItem[] {
  if (!menu || menu.isActive === false || !Array.isArray(menu.items)) return [];

  type DraftNode = NavTreeItem & { parentKey: string | null; order: number };

  const nodes: DraftNode[] = [];
  const byKey = new Map<string, DraftNode>();

  for (let idx = 0; idx < menu.items.length; idx++) {
    const raw = menu.items[idx];
    if (raw.status && raw.status !== 'published') continue;
    const label = raw.label?.trim();
    if (!label) continue;
    const href = resolveMenuItemHref(raw, site, locale);
    if (!href) continue;

    const key = raw.key?.trim() || raw.id || `item-${idx}`;
    const node: DraftNode = {
      key,
      label,
      href,
      description: raw.description?.trim() || undefined,
      newTab: raw.newTab === true,
      event: actionEvent(href, site, locale),
      children: [],
      parentKey: raw.parentKey?.trim() || null,
      order:
        typeof raw.menuOrder === 'number' && Number.isFinite(raw.menuOrder) ? raw.menuOrder : idx,
    };
    nodes.push(node);
    byKey.set(key, node);
  }

  const roots: DraftNode[] = [];
  for (const node of nodes) {
    if (node.parentKey && node.parentKey !== node.key && byKey.has(node.parentKey)) {
      byKey.get(node.parentKey)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (list: DraftNode[]): NavTreeItem[] =>
    list
      .sort((a, b) => a.order - b.order)
      .map(({ key, label, href, description, newTab, event, children }) => ({
        key,
        label,
        href,
        description,
        newTab,
        event,
        children: sortTree(children as DraftNode[]),
      }));

  return sortTree(roots);
}
