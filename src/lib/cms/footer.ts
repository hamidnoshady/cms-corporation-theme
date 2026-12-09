import type { Locale, NavTreeItem } from './types';
import { getDict } from '../i18n/dict';

export type FooterNavLink = {
  key?: string;
  label: string;
  href: string;
  description?: string;
  newTab?: boolean;
  event?: 'demo_cta' | 'onboarding_click';
  children?: NavTreeItem[];
};

export type FooterColumn = {
  title: string;
  links: FooterNavLink[];
};

function canonicalSlug(href: string): string {
  const clean = href
    .split(/[?#]/)[0]
    .replace(/^\/(fa|en)(?=\/|$)/, '')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  return clean;
}

const PRODUCT_SLUGS = new Set(['features', 'restaurants', 'pricing', 'product']);
const COMPANY_SLUGS = new Set(['about', 'blog', 'posts', 'team', 'contact']);
const RESOURCE_SLUGS = new Set(['demo', 'search', 'privacy', 'guides', 'faq', 'docs']);

/**
 * Group footer navigation items into 2–3 balanced editorial columns without
 * losing or fabricating any CMS link.
 */
export function groupFooterColumns(nav: FooterNavLink[], locale: Locale): FooterColumn[] {
  const t = getDict(locale);
  if (!nav.length) return [];

  // If the CMS menu already defines nested sections, respect that hierarchy directly.
  const nestedGroups = nav.filter((item) => item.children && item.children.length > 0);
  if (nestedGroups.length > 0) {
    const columns: FooterColumn[] = nestedGroups.slice(0, 3).map((group) => ({
      title: group.label,
      links: [
        { key: group.key, label: group.label, href: group.href, newTab: group.newTab },
        ...(group.children ?? []),
      ],
    }));
    const standalone = nav.filter((item) => !item.children || item.children.length === 0);
    if (standalone.length > 0) {
      if (columns.length < 3) {
        columns.push({ title: t.navigation, links: standalone });
      } else {
        columns[columns.length - 1] = {
          ...columns[columns.length - 1],
          links: [...columns[columns.length - 1].links, ...standalone],
        };
      }
    }
    return columns;
  }

  // Flat list: deduplicate by href while preserving CMS order.
  const seen = new Set<string>();
  const unique = nav.filter((item) => {
    const id = `${item.href}::${item.label}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });

  if (unique.length <= 4) {
    return [{ title: t.navigation, links: unique }];
  }

  const product: FooterNavLink[] = [];
  const company: FooterNavLink[] = [];
  const resources: FooterNavLink[] = [];
  const extra: FooterNavLink[] = [];

  for (const item of unique) {
    const slug = canonicalSlug(item.href);
    if (PRODUCT_SLUGS.has(slug)) product.push(item);
    else if (COMPANY_SLUGS.has(slug)) company.push(item);
    else if (RESOURCE_SLUGS.has(slug)) resources.push(item);
    else extra.push(item);
  }

  // Place uncategorized CMS links into the smallest bucket so columns stay balanced.
  for (const item of extra) {
    const buckets = [product, company, resources].sort((a, b) => a.length - b.length);
    buckets[0].push(item);
  }

  const columns: FooterColumn[] = [];
  if (product.length) columns.push({ title: t.footerProduct, links: product });
  if (company.length) columns.push({ title: t.footerCompany, links: company });
  if (resources.length) columns.push({ title: t.footerResources, links: resources });

  return columns;
}
