import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { responsiveFontSizeCss, TYPOGRAPHY_ROLES } from '../src/lib/cms/typography';
import { findMenuForLocation, resolveMenuTree } from '../src/lib/cms/menus';
import { matchRedirect, normalizeRedirectPath } from '../src/lib/cms/redirects';
import { proxyQuery } from '../src/lib/cms/proxy';
import { brandingLogos } from '../src/lib/cms/urls';
import type { MenuDoc, RedirectDoc, SiteDescriptor } from '../src/lib/cms/types';

const sampleSite: SiteDescriptor = {
  id: 'site-1',
  contractVersion: 1,
  domain: 'example.test',
  name: 'Apex Test',
  slug: 'apex-test',
  status: 'active',
  type: 'business',
  defaultLocale: 'fa',
  availableLocales: ['fa', 'en'],
  menus: {
    items: [
      { id: 'm1', slug: 'main-nav', location: 'header' },
      { id: 'm2', slug: 'footer-nav', locations: ['footer'] },
    ],
  },
};

test('eshobe.theme.json satisfies latest CMS manifest, showcase, and responsiveFontSize contract', () => {
  const manifestPath = path.resolve(process.cwd(), 'eshobe.theme.json');
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    siteTypes?: string[];
    showcase?: { dataset?: string };
    capabilities?: Record<string, unknown>;
    settings?: Record<string, Record<string, unknown>>;
  };

  assert.equal(raw.showcase?.dataset, 'business');
  assert.ok(Array.isArray(raw.siteTypes) && raw.siteTypes.includes('business'));
  assert.equal(raw.capabilities?.blog, true);
  assert.equal(raw.capabilities?.search, true);
  assert.equal(raw.capabilities?.comments, true);
  assert.equal(raw.capabilities?.customContent, true);
  assert.equal(raw.capabilities?.menus, true);
  assert.equal(raw.capabilities?.redirects, true);
  assert.equal(raw.capabilities?.responsiveTypography, true);

  const settings = Object.values(raw.settings ?? {});
  const fontSettings = settings.filter((s) => s.type === 'responsiveFontSize');
  assert.equal(fontSettings.length, TYPOGRAPHY_ROLES.length);

  for (const s of fontSettings) {
    assert.equal(s.unit, 'px');
    assert.equal(s.group, 'design');
    assert.ok(s.category === 'typography' || s.category === 'navigation');
    assert.equal(typeof s.min, 'number');
    assert.equal(typeof s.max, 'number');
    assert.equal(typeof s.step, 'number');
    assert.ok((s.min as number) < (s.max as number));
    const def = s.default as Record<string, unknown>;
    assert.equal(typeof def.desktop, 'number');
    assert.equal(typeof def.tablet, 'number');
    assert.equal(typeof def.mobile, 'number');
    assert.deepEqual(s.locales, ['fa', 'en']);
  }
});

test('responsiveFontSizeCss emits desktop, tablet, mobile, and locale-specific px rules', () => {
  const css = responsiveFontSizeCss({
    displaySize: {
      desktop: 64,
      tablet: 48,
      mobile: 36,
      unit: 'px',
      locales: {
        fa: { desktop: 56, tablet: 44, mobile: 34 },
      },
    },
    bodySize: {
      desktop: 17,
      tablet: 17,
      mobile: 15,
      unit: 'px',
    },
  });

  assert.match(css, /:root\{--fs-display:64px;--fs-body:17px;\}/);
  assert.match(css, /:root\[lang="fa"\]\{--fs-display:56px;\}/);
  assert.match(css, /@media \(max-width:1023px\)\{.*--fs-display:48px;/);
  assert.match(css, /@media \(max-width:767px\)\{.*--fs-display:36px;--fs-body:15px;/);
});

test('responsiveFontSizeCss ignores legacy scalar percent numbers and out-of-range/malicious values', () => {
  const css = responsiveFontSizeCss({
    displaySize: 100, // legacy percent scalar — must NEVER become 100px
    headingSize: { desktop: 999, unit: 'px' }, // above max (56)
    bodySize: { desktop: '16px; } body { display: none' as unknown as number, unit: 'px' },
    navSize: { desktop: 14, unit: 'rem' as unknown as 'px' },
  });

  assert.equal(css, '');
});

test('menus helper resolves active menus, published items, parentKey nesting, and menuOrder', () => {
  assert.equal(findMenuForLocation(sampleSite, 'header')?.slug, 'main-nav');
  assert.equal(findMenuForLocation(sampleSite, 'footer')?.slug, 'footer-nav');

  const menu: MenuDoc = {
    id: 'm1',
    slug: 'main-nav',
    isActive: true,
    items: [
      { key: 'b', label: 'Pricing', url: '/pricing', menuOrder: 2, status: 'published' },
      { key: 'a', label: 'Features', url: '/features', menuOrder: 1, status: 'published' },
      {
        key: 'a-1',
        parentKey: 'a',
        label: 'POS',
        url: '/restaurants',
        menuOrder: 1,
        status: 'published',
      },
      { key: 'draft', label: 'Hidden', url: '/hidden', menuOrder: 3, status: 'draft' },
      { key: 'bad', label: 'Evil', url: 'javascript:alert(1)', menuOrder: 4, status: 'published' },
    ],
  };

  const tree = resolveMenuTree(menu, sampleSite, 'en');
  assert.equal(tree.length, 2);
  assert.equal(tree[0].label, 'Features');
  assert.equal(tree[0].href, '/en/features');
  assert.equal(tree[0].children.length, 1);
  assert.equal(tree[0].children[0].href, '/en/restaurants');
  assert.equal(tree[1].label, 'Pricing');

  // Inactive menu returns empty tree
  assert.deepEqual(resolveMenuTree({ ...menu, isActive: false }, sampleSite, 'en'), []);
});

test('redirects helper normalizes paths, skips self-redirects, and preserves query string', () => {
  assert.equal(normalizeRedirectPath('old-page/'), '/old-page');
  assert.equal(normalizeRedirectPath('/'), '/');

  const rules: RedirectDoc[] = [
    { from: '/self', to: { type: 'custom', url: '/self' } },
    { from: '/old-pricing/', to: { type: 'custom', url: '/pricing' } },
    {
      from: '/legacy-post',
      to: {
        type: 'reference',
        reference: { relationTo: 'posts', value: { id: 'p1', slug: 'shift-closing', _status: 'published' } },
      },
    },
  ];

  assert.equal(matchRedirect('/self', '', rules, sampleSite, 'fa'), null);
  assert.equal(
    matchRedirect('/old-pricing', '?utm_source=test', rules, sampleSite, 'fa'),
    '/pricing?utm_source=test',
  );
  assert.equal(
    matchRedirect('/legacy-post', '', rules, sampleSite, 'en'),
    '/en/posts/shift-closing',
  );
});

test('proxyQuery forces visibility filters on menus, comments, and content-entries', () => {
  const commentsParams = new URLSearchParams('where[status][equals]=pending&limit=20&site=other');
  const query = proxyQuery(commentsParams, false, { 'where[status][equals]': 'approved' });
  assert.equal(query['where[status][equals]'], 'approved');
  assert.equal(query.limit, '20');
  assert.equal(query.site, undefined);

  const menuQuery = proxyQuery(new URLSearchParams('where[isActive][equals]=false'), false, {
    'where[isActive][equals]': 'true',
  });
  assert.equal(menuQuery['where[isActive][equals]'], 'true');
});

test('brandingLogos resolves compactLogo, homeLogo, lightLogo, darkLogo, and defaultOgImage aliases', () => {
  const logos = brandingLogos({
    ...sampleSite,
    branding: {
      logo: { url: '/api/media/file/primary.svg' },
      logoCompact: { url: '/api/media/file/compact.svg' },
      homeLogo: { url: '/api/media/file/home.svg' },
      darkLogo: { url: '/api/media/file/dark.svg' },
      defaultOgImage: { url: '/api/media/file/og.png' },
    },
  });

  assert.equal(logos.primary, '/api/media/file/primary.svg');
  assert.equal(logos.compact, '/api/media/file/compact.svg');
  assert.equal(logos.home, '/api/media/file/home.svg');
  assert.equal(logos.light, '/api/media/file/primary.svg');
  assert.equal(logos.dark, '/api/media/file/dark.svg');
  assert.equal(logos.social, '/api/media/file/og.png');
});
