import type { Locale, RedirectDoc, SiteDescriptor } from './types';
import { localePath, pagePath, safeHref } from './urls';

/**
 * Normalizes an incoming route path for per-site redirect lookup:
 * leading `/`, no query/hash, no trailing slash except `/` itself.
 */
export function normalizeRedirectPath(input: string): string {
  const clean = input.split(/[?#]/, 1)[0]?.trim() ?? '/';
  if (!clean || clean === '/') return '/';
  const withLead = clean.startsWith('/') ? clean : `/${clean}`;
  return withLead.length > 1 ? withLead.replace(/\/+$/, '') : '/';
}

/**
 * Resolves a single-hop permanent redirect from tenant redirect rules.
 * Ignores self-rules, validates safe targets, and preserves incoming query
 * parameters when the redirect destination does not specify its own query string.
 */
export function matchRedirect(
  pathname: string,
  incomingSearch: string,
  redirects: RedirectDoc[],
  site: SiteDescriptor,
  locale: Locale,
): string | null {
  const normalized = normalizeRedirectPath(pathname);
  const decoded = (() => {
    try {
      return normalizeRedirectPath(decodeURIComponent(normalized));
    } catch {
      return normalized;
    }
  })();

  const rule = redirects.find((r) => {
    if (!r.from) return false;
    const fromNorm = normalizeRedirectPath(r.from);
    return fromNorm === normalized || fromNorm === decoded;
  });
  if (!rule?.to) return null;

  let target: string | null = null;
  if (rule.to.type === 'reference' && rule.to.reference?.value) {
    const ref = rule.to.reference.value;
    if (typeof ref === 'object') {
      if (ref._status && ref._status !== 'published') return null;
      const rel = rule.to.reference.relationTo ?? 'pages';
      if (rel === 'posts' && ref.slug) {
        target = localePath(`/posts/${encodeURIComponent(ref.slug)}`, locale, site.defaultLocale);
      } else if (ref.slug || ref.id) {
        target = localePath(pagePath(ref.id, ref.slug, site), locale, site.defaultLocale);
      }
    }
  } else if (rule.to.url) {
    const safe = safeHref(rule.to.url);
    if (safe) {
      target = safe.startsWith('/') ? localePath(safe, locale, site.defaultLocale) : safe;
    }
  }

  if (!target) return null;

  // Ignore exact self-rules (prevent redirect loops).
  const targetPath = target.startsWith('/') ? normalizeRedirectPath(target) : null;
  if (targetPath && (targetPath === normalized || targetPath === decoded)) return null;

  // Preserve incoming query string if target has none.
  const query = incomingSearch.startsWith('?')
    ? incomingSearch
    : incomingSearch
      ? `?${incomingSearch}`
      : '';
  if (query && !target.includes('?')) {
    const hashIdx = target.indexOf('#');
    if (hashIdx >= 0) {
      return `${target.slice(0, hashIdx)}${query}${target.slice(hashIdx)}`;
    }
    return `${target}${query}`;
  }

  return target;
}
