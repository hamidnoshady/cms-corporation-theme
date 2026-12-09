# Conformance audit — Apex against the Eshobe CMS Theme API

**Question:** is this theme actually built for the CMS API described in
[`hamidnoshady/eshobe-cms/docs/THEME_API.md`](https://github.com/hamidnoshady/eshobe-cms/blob/main/docs/THEME_API.md)?

**Answer: yes.** The theme targets deployed-theme contract **v1** end to end: it
bootstraps from `GET /api/site`, reads published content with the site key, renders
the business block set, resolves content bindings by stable id, verifies the v1
revalidation signature, serves the manifest's health path locally, and ships the
`proxiesApi` surface its manifest promises. Three deviations and four gaps are
listed below with what was fixed in this pass and what is deliberately left out.

| | |
|---|---|
| Spec | [`docs/THEME_API.md`](./THEME_API.md), synced from `eshobe-cms@0b7eb5a` (docs last changed 2026-10-27), `contractVersion = 1` |
| Manifest | validated with the CMS's own parser (`src/lib/deploy/manifest.ts`) — `ok: true`, `deployment.strategy = registry_image`, `build.buildPack = dockerfile`, no rejected fields |
| Runtime helpers | `vendor/site-runtime` is **byte-identical** to `packages/site-runtime/dist` at that commit (`index/format/money/theme/blocks/slug/locale/digits`) |
| Local evidence | `pnpm typecheck` ✅ · `pnpm lint` ✅ · `pnpm test` ✅ 45/45 · `pnpm build` ✅ · `pnpm test:e2e` ✅ 38/38 |

---

## 1. Conformance matrix

Legend: **✅** conformant · **◑** conformant in substance, documented deviation ·
**—** not applicable to this theme · **✗** gap (see §3).

| Spec section | What it requires | Apex | Where |
|---|---|---|---|
| §1 steps 1–10, 12–14 | App, runtime helpers, manifest, keyed CMS client, `/api/site` before paint, blocks, media, health, signed revalidate, Docker, GitHub, registration | ✅ | `src/lib/cms/*`, `src/app/api/health`, `src/app/api/revalidate`, `Dockerfile` |
| §1 step 11 | `proxiesApi: true` → CMS-owned `/api/*` answered on this origin | ✅ *(fixed)* | `src/lib/cms/proxy.ts` |
| §2 tenancy | Tenant from `Host` or site key; never `?site=` / body | ✅ | `src/lib/cms/client.ts` (Bearer only), `src/proxy.ts` (host allowlist) |
| §2 lifecycle | `suspended`/`archived` serve no content | ✅ 200 `noindex` holding page (`HoldingState`) + empty sitemap/robots | `src/app/layout.tsx`, `src/components/chrome/HoldingState.tsx` |
| §2 Persian-first / money | Runtime formatters only, no raw `Intl`, no hardcoded unit | ✅ | `grep` finds no `toLocaleDateString`/`toFixed`/`تومان`; prices only via `formatPrice` (catalogue) and `formatNumber` + `plan.unit` (pricing block) |
| §3 base URL & auth | Keyed server reads against `ESHOBE_CMS_URL`, never rewriting `Host` | ✅ | `client.ts` sends `Authorization`; `origin.ts` additionally rejects a self-origin loop |
| §3 query language | Envelope, `locale`, `fallbackLocale=false`, `depth`, `where`, `sort`, pagination, `draft` only when authenticated | ✅ | `source.ts` (`published` const, `hasNextPage` paging), `hydrateBlock`, `getPageBySlug` |
| §4 `/api/site` | `contractVersion` enforced; `status`, `availableLocales`, `blocks`, `theme`, `branding`, `menus`, `themeRuntime`, `media` consumed & exposed | ✅ | `source.ts`, `src/app/api/site/route.ts`, `layout.tsx`, `Blocks.tsx` (`site.blocks` allowlist) |
| §4 caching | Cache descriptor & public reads in memory, serve stale on brief outage, drop on revalidation | ✅ | `StaleCache` 30 s TTL / 300 s stale, `invalidateCmsCache()` in `/api/revalidate` |
| §4 `media.origin` | Build media URLs from `media.origin` + `basePath` | ◑ relative `/api/media/file/*`, resolved through own proxy | `src/lib/cms/urls.ts` `mediaSrc` |
| §5 locale rules | Unserved locale → 404, not a silent fallback | ✅ | `loadSnapshot()` → `notFound()` |
| §6 collections | `pages`, `posts`, `categories`, `media`, `forms`, `menus`, `comments`, `content-entries`, `taxonomy-*`, `theme`, `header`/`footer` globals | ✅ | `src/lib/cms/source.ts`, `src/lib/cms/menus.ts`, `src/components/cms/*` |
| §6 `search` | Searchable posts/pages/custom-entries index + live modal search | ✅ | `/search`, `/api/site-search`, `src/components/cms/SearchView.tsx`, `src/components/chrome/SearchModal.tsx` |
| §6 `redirects` | Per-site 308 permanent redirects before 404 (one hop, self-rule ignored, query preserved) | ✅ | `src/lib/cms/redirects.ts`, `src/app/[[...path]]/page.tsx` |
| §6 `form-submissions` | CMS-native Form Builder intake (`POST /api/form-submissions`) + optional Biza Miz lead webhook (`/api/leads`) | ✅ | `src/app/api/form-submissions/route.ts`, `src/app/api/leads/route.ts`, `src/components/forms/DemoForm.tsx` |
| §7 ecommerce | Product grid, checkout, receipts | — manifest declares `siteTypes: ["business"]`, `capabilities.commerce: false` | `eshobe.theme.json` |
| §8 blocks | Every allowed block for the site type renders; unknown block warns and renders nothing | ✅ 13/13 business blocks (`productGrid` is store-only) | `src/components/blocks/Blocks.tsx` |
| §8 `mediaBlock.size/aspect` | Size and aspect honoured (`narrow`/`content`/`wide`/`full`, `16/9`, `4/3`, `1/1`, etc.) | ✅ | `Blocks.tsx`, `MediaFigure.tsx`, `RichText.tsx` |
| §8 rich text | Per-node `dir` from `data.root.direction`, lexical block nodes | ✅ incl. `mediaBlock`/`mediaGrid` nodes | `RichText.tsx` |
| §9 theming | Emit tenant tokens + responsive typography CSS, editor save = no rebuild | ✅ `--tenant-*`, `data-radius`, `responsiveFontSizeCss()` | `layout.tsx`, `typography.ts`, `globals.css` |
| §9 logical utilities | No `ml-*`/`pl-*`/`text-left` | ✅ none in `src/` | `grep` |
| §10 i18n | `formatDate`, `formatNumber`, `formatPrice`, `toLocaleDigits`; Persian-safe slugs | ✅ | throughout |
| §11 routing | Default locale unprefixed (+ strip), other locales prefixed, canonical by binding id, redirect bound pages to their section route | ✅ | `src/proxy.ts`, `src/lib/cms/urls.ts` `pagePath`, `[[...path]]/page.tsx` |
| §11 reserved routes | `/posts`, `/blog`, `/posts/<slug>`, `/blog/<slug>`, `/search` (+ `?category=` filter) | ✅ | `[[...path]]/page.tsx`, `BlogIndex.tsx` |
| §12 media | Private bucket streamed through CMS, `media.sizes.*` preferred for cards/grids/avatars | ✅ | `proxy.ts`, `urls.ts` (`mediaVariant`), `MediaFigure.tsx` |
| §13 SEO | Canonical, hreflang + `x-default`, sitemap with alternates, robots, JSON-LD, noindex on preview/showcase | ✅ | `src/lib/seo.ts`, `sitemap.ts`, `robots.ts`, `src/proxy.ts` |
| §13 OG image | Per-site social metadata | ◑ uses `page.meta.image` / `branding.socialImage` | `seo.ts` |
| §14 security | No draft leakage, no tenant override, fail closed, key never logged | ✅ | `source.ts`, `proxy.ts`, `diagnostics.ts` |
| §17 revalidation | HMAC-SHA256 over **raw body only**, timestamp unsigned, answer fast, 2xx | ✅ + `siteId` mismatch → `200 {purged:false}` | `src/app/api/revalidate/route.ts`, `security/signatures.ts` |
| §17b manifest & showcase | Validated by `validate:manifest` CI gate; `showcase.dataset = "business"`; read-only `403 showcase-read-only` on writes; `X-Eshobe-Dataset-Revision` forwarded | ✅ | `eshobe.theme.json`, `scripts/validate-manifest.mjs`, `src/lib/cms/proxy.ts` |
| §17b preview | `/next/preview?path=&previewSecret=&token=` honours the editor handoff | ✅ secret + CMS-verified editor membership + short-lived HMAC cookie | `src/app/next/preview/route.ts`, `security/preview.ts` |
| §17b performance | Cached descriptor & content, timer expiry, stale on outage, cheap local health, immutable image | ✅ | `cache.ts`, `health/route.ts`, `Dockerfile` |

---

## 2. Deviations that are deliberate

1. **Descriptor shape.** `GET /api/site` on the theme origin answers the theme's own
   filtered descriptor (`contractVersion`, `status`, locales, blocks, theme, branding,
   `menus`, `payments`, `shipping`, `themeRuntime`, `store`, `media`, plus
   `X-Eshobe-Dataset-Revision`) while stripping internal `id` and `domainVerified`.
2. **Theme tokens.** The theme maps validated hex values to `--tenant-*` and lets
   `globals.css` rebind `--primary/--accent/--background/--foreground` so both dark
   and light palettes stay contrast-safe.
3. **Hardened writes.** `/api/form-submissions` (CMS Form Builder) and `/api/leads`
   (Biza Miz CRM) enforce same-origin, rate limits, honeypot, timed HMAC challenge,
   and tenant form validation before forwarding server-side; the catch-all `/api/*`
   proxy remains read-only (`403 showcase-read-only` in showcase mode, `405` otherwise).

---

## 3. Re-verifying

```bash
pnpm validate:manifest
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm smoke
```

