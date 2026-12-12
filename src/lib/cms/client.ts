import 'server-only';
import { createHash } from 'node:crypto';
import { StaleCache } from './cache';
import {
  CmsError,
  classifyFetchError,
  classifyStatus,
  describeFetchError,
  type CmsFailure,
} from './errors';
import { newCorrelationId, reportCmsFailure } from './diagnostics';
import {
  cmsConfigured,
  cmsKey,
  cmsUrlRaw,
  resolveCmsOrigin,
  safeCmsOrigin,
  type CmsConfig,
} from './origin';

export { CmsError } from './errors';

/**
 * One cache per process, not per bundle. Next.js can evaluate a shared module
 * once for the route handlers and again for the page renderers; module-level
 * state would then leave the renderer's cache untouched by a CMS purge.
 */
const shared = globalThis as typeof globalThis & {
  __apexCmsState?: {
    descriptor: StaleCache;
    content: StaleCache;
    revisions: Map<string, string>;
  };
};
const state = (shared.__apexCmsState ??= {
  descriptor: new StaleCache(),
  content: new StaleCache(30_000, 300_000, 256),
  revisions: new Map<string, string>(),
});

const descriptorCache = state.descriptor;
const contentCache = state.content;
const datasetRevisions = state.revisions;

export const cmsEnabled = () => cmsConfigured();
export const showcaseEnabled = () => process.env.ESHOBE_SHOWCASE === 'true';
export const demoEnabled = () =>
  !cmsUrlRaw() &&
  !cmsKey().trim() &&
  (process.env.APEX_DEMO_MODE === 'true' || process.env.NODE_ENV === 'development');
export const cmsTag = () =>
  `cms:${createHash('sha256').update(`${cmsUrlRaw()}|${cmsKey()}`).digest('hex').slice(0, 24)}`;
export const published = { 'where[_status][equals]': 'published', draft: 'false' } as const;

export function getDatasetRevision(): string | null {
  return datasetRevisions.get(cmsTag()) ?? null;
}

export type CmsMode = 'cms' | 'demo' | 'unconfigured' | 'invalid';
/** Reported by liveness/readiness; never triggers a network call. */
export function cmsMode(): CmsMode {
  if (cmsConfigured()) return resolveCmsOrigin().ok ? 'cms' : 'invalid';
  if (cmsUrlRaw() || cmsKey().trim()) return 'invalid';
  return demoEnabled() ? 'demo' : 'unconfigured';
}

/**
 * The configuration reason code for an invalid mode (never a host, key or hint).
 * Exposed by `/api/health` so an operator can see which rule failed without
 * container log access; null when the configuration is usable.
 */
export function cmsConfigIssue(): string | null {
  if (!cmsConfigured()) {
    if (cmsUrlRaw() && !cmsKey().trim()) return 'cms_key_missing';
    if (cmsKey().trim() && !cmsUrlRaw()) return 'cms_url_missing';
    return null;
  }
  const config = resolveCmsOrigin();
  return config.ok ? null : config.failure;
}

export function invalidateCmsCache() {
  // A purge is the CMS telling us its content changed. The content entries are
  // dropped so the edit shows on the next request, while the descriptor keeps
  // its stale copy: the outage path must still serve the last good descriptor.
  descriptorCache.invalidate();
  contentCache.clear();
  datasetRevisions.delete(cmsTag());
}

/** A logged, fail-closed error for a rejected or missing CMS configuration. */
export function cmsConfigFailure(config: Exclude<CmsConfig, { ok: true }>, correlationId = '') {
  const failure: CmsFailure =
    config.failure === 'cms_key_missing'
      ? 'key_missing'
      : config.failure === 'cms_url_missing'
        ? 'config_missing'
        : 'config_invalid';
  // A full `[cms]` line goes to the log; the reason code also rides on the error
  // message (e.g. `[config_invalid:cms_url_self_origin]`) so the rule that fired is
  // visible even when only the framework's error log is available. Neither carries
  // an env value, a header or the bearer key.
  reportCmsFailure({
    failure,
    correlationId,
    origin: safeCmsOrigin(),
    reason: config.failure,
    hint: config.hint,
  });
  return new CmsError(failure, correlationId, undefined, config.failure);
}

const KEY_HINT = 'Set ESHOBE_API_KEY to the site-scoped key issued by Eshobe for this deployment.';

/** The precise, logged, fail-closed configuration error for this process. */
export function cmsConfigurationError(correlationId = newCorrelationId()): CmsError {
  const config = resolveCmsOrigin();
  if (!config.ok) return cmsConfigFailure(config, correlationId);
  if (!cmsKey().trim())
    return cmsConfigFailure(
      { ok: false, failure: 'cms_key_missing', hint: KEY_HINT },
      correlationId,
    );
  return new CmsError('config_invalid', correlationId, undefined, 'cms_config_unknown');
}

/** Resolve the approved CMS base (origin + optional base path) or fail closed. */
export function requireCmsOrigin(correlationId = newCorrelationId()): {
  base: string;
  origin: string;
} {
  const config = resolveCmsOrigin();
  if (!config.ok || !cmsKey().trim()) throw cmsConfigurationError(correlationId);
  return { base: config.base, origin: new URL(config.base).origin };
}

/** A logged error for a descriptor that violates the render contract. */
export function cmsFailureError(
  failure: Extract<CmsFailure, 'contract_mismatch' | 'site_mismatch'>,
  path?: string,
): CmsError {
  const correlationId = newCorrelationId();
  reportCmsFailure({ failure, correlationId, origin: safeCmsOrigin(), path: path ?? null });
  return new CmsError(failure, correlationId);
}

export type Query = Record<string, string | number | boolean | undefined>;
export type CmsGetOptions = { staleOnError?: boolean };

const validPath = (path: string) =>
  path.startsWith('/api/') &&
  !path.includes('..') &&
  !path.includes('?') &&
  !/[\\\u0000-\u001f]/.test(path);

async function request(
  origin: URL,
  base: string,
  path: string,
  search: string,
  correlationId: string,
  init: RequestInit,
  passthrough = false,
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(base + path + search, init);
  } catch (error) {
    const failure = classifyFetchError(error);
    reportCmsFailure({
      failure,
      correlationId,
      origin: origin.origin,
      path,
      cause: describeFetchError(error),
    });
    throw new CmsError(failure, correlationId);
  }
  if (!res.ok) {
    const failure = classifyStatus(res.status);
    // Media passthrough answers 304/404/416 itself; only log real upstream faults.
    const noteworthy = failure !== 'not_found' && !(passthrough && res.status === 416);
    if (noteworthy)
      reportCmsFailure({
        failure,
        correlationId,
        origin: origin.origin,
        path,
        upstreamStatus: res.status,
      });
    if (passthrough) return res;
    // Never read an upstream error body into memory or into a log.
    void res.body?.cancel().catch(() => {});
    throw new CmsError(failure, correlationId, res.status);
  }
  return res;
}

export async function cmsGet<T>(
  path: string,
  query?: Query,
  draft = false,
  options?: CmsGetOptions,
): Promise<T> {
  const correlationId = newCorrelationId();
  const { base, origin } = requireCmsOrigin(correlationId);
  if (!validPath(path)) {
    reportCmsFailure({ failure: 'request_invalid', correlationId, origin, path });
    throw new CmsError('request_invalid', correlationId);
  }
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) search.set(k, String(v));
  const load = async (): Promise<T> => {
    const res = await request(
      new URL(origin),
      base,
      path,
      search.size ? `?${search}` : '',
      correlationId,
      {
        headers: { Authorization: `Bearer ${cmsKey()}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
        redirect: 'error',
        // One cache, owned by this module (see `contentCache`/`descriptorCache`).
        // Next's data cache cannot be purged reliably from a route handler: the
        // handler and the page renderer can hold separate bundle instances, so a
        // `revalidateTag` there would leave the renderer serving a stale edit.
        cache: 'no-store' as const,
      },
    );
    if (path === '/api/site') {
      const rev = res.headers.get('x-eshobe-dataset-revision');
      if (rev && /^[A-Za-z0-9._:@/-]{1,128}$/.test(rev)) {
        datasetRevisions.set(cmsTag(), rev);
      } else {
        datasetRevisions.delete(cmsTag());
      }
    }
    try {
      return (await res.json()) as T;
    } catch {
      reportCmsFailure({
        failure: 'invalid_response',
        correlationId,
        origin,
        path,
        upstreamStatus: res.status,
        cause: 'invalid json',
      });
      throw new CmsError('invalid_response', correlationId, res.status);
    }
  };
  const cacheKey = `${cmsTag()}:${base}${path}?${search}`;
  // Descriptor responses authenticated by a site key are private upstream; safe
  // process caching must include the credential hash, never a caller's ?site.
  if (path === '/api/site' && !draft) {
    return descriptorCache.get(cacheKey, load);
  }
  if (options?.staleOnError && !draft) {
    return contentCache.get(cacheKey, load);
  }
  return load();
}

export async function cmsPost<T>(path: string, body: unknown): Promise<T> {
  const correlationId = newCorrelationId();
  const { base, origin } = requireCmsOrigin(correlationId);
  if (!validPath(path)) {
    reportCmsFailure({ failure: 'request_invalid', correlationId, origin, path });
    throw new CmsError('request_invalid', correlationId);
  }
  const res = await request(new URL(origin), base, path, '', correlationId, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cmsKey()}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
    cache: 'no-store',
  });
  try {
    return (await res.json()) as T;
  } catch {
    reportCmsFailure({
      failure: 'invalid_response',
      correlationId,
      origin,
      path,
      upstreamStatus: res.status,
      cause: 'invalid json',
    });
    throw new CmsError('invalid_response', correlationId, res.status);
  }
}

export function siteOrigin() {
  const value =
    process.env.ESHOBE_PUBLIC_ORIGIN ??
    (process.env.ESHOBE_SITE_DOMAIN ? `https://${process.env.ESHOBE_SITE_DOMAIN}` : undefined) ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    'http://localhost:3000';
  try {
    return new URL(value).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function deploymentIsPreview() {
  if (demoEnabled() || showcaseEnabled() || process.env.APEX_NOINDEX === 'true') return true;
  const canonical = process.env.ESHOBE_SITE_DOMAIN;
  return !canonical || new URL(siteOrigin()).host !== canonical;
}

export async function cmsMedia(path: string, method: string, range: string | null) {
  const correlationId = newCorrelationId();
  const { base, origin } = requireCmsOrigin(correlationId);
  if (!validPath(path)) {
    reportCmsFailure({ failure: 'request_invalid', correlationId, origin, path });
    throw new CmsError('request_invalid', correlationId);
  }
  return request(
    new URL(origin),
    base,
    path,
    '',
    correlationId,
    {
      method,
      headers: { Authorization: `Bearer ${cmsKey()}`, ...(range ? { Range: range } : {}) },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    },
    true,
  );
}
