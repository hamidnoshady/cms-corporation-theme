import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { responsiveFontSizeCss, TYPOGRAPHY_ROLES } from '../src/lib/cms/typography';
import { findMenuForLocation, resolveMenuTree } from '../src/lib/cms/menus';
import { matchRedirect, normalizeRedirectPath } from '../src/lib/cms/redirects';
import { proxyQuery } from '../src/lib/cms/proxy';
import { brandingLogos, mediaVariant, pagePath } from '../src/lib/cms/urls';
import { cmsFormFields, validateCmsFormFields } from '../src/lib/integrations/form-schema';
import type { FormDoc, Media, MenuDoc, RedirectDoc, SiteDescriptor } from '../src/lib/cms/types';
import { validateManifest } from '../scripts/validate-manifest.mjs';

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
        reference: {
          relationTo: 'posts',
          value: { id: 'p1', slug: 'shift-closing', _status: 'published' },
        },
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

test('validateManifest passes on eshobe.theme.json and rejects invalid showcase or platform env keys', () => {
  const manifestPath = path.resolve(process.cwd(), 'eshobe.theme.json');
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.deepEqual(validateManifest(raw), []);

  const badDataset = validateManifest({ ...raw, showcase: { dataset: 'retail' } });
  assert.ok(badDataset.some((e: string) => e.includes('requires siteTypes to include store')));

  const missingShowcase = validateManifest({ ...raw, showcase: undefined });
  assert.ok(missingShowcase.some((e: string) => e.includes('showcase.dataset is required')));

  const platformKey = validateManifest({
    ...raw,
    env: [...raw.env, { key: 'ESHOBE_API_KEY', source: 'tenant', required: false, secret: true }],
  });
  assert.ok(platformKey.some((e: string) => e.includes('platform-owned')));
});

test('cmsFormFields & validateCmsFormFields support generic Eshobe business showcase forms without forcing CRM phone', () => {
  const businessForm: FormDoc = {
    id: 'form-contact',
    title: 'تماس با ما',
    submitButtonLabel: 'ارسال پیام',
    fields: [
      { blockType: 'text', name: 'name', label: 'نام و نام خانوادگی', required: true },
      { blockType: 'email', name: 'email', label: 'ایمیل', required: true },
      { blockType: 'textarea', name: 'message', label: 'پیام', required: true },
      { blockType: 'text', name: 'site', label: 'Evil tenant override' },
      { blockType: 'payment', name: 'amount', label: 'Unsupported' },
      {
        blockType: 'message',
        message: { root: { type: 'root', children: [{ type: 'text', text: 'Note' }] } },
      },
    ],
  };

  const fields = cmsFormFields(businessForm);
  assert.deepEqual(
    fields.map((f) => f.name ?? f.blockType),
    ['name', 'email', 'message', 'message'],
  );

  const ok = validateCmsFormFields(
    { name: 'علی رضایی', email: 'ali@example.com', message: 'سلام، درخواست اطلاعات دارم.' },
    fields,
  );
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.submissionData, [
    { field: 'name', value: 'علی رضایی' },
    { field: 'email', value: 'ali@example.com' },
    { field: 'message', value: 'سلام، درخواست اطلاعات دارم.' },
  ]);

  const invalid = validateCmsFormFields({ name: '', email: 'not-an-email', message: 'hi' }, fields);
  assert.equal(invalid.errors.name, 'required');
  assert.equal(invalid.errors.email, 'invalid');
});

test('mediaVariant prefers CMS sizes variants when safe and falls back to original tenant media', () => {
  const media: Media = {
    url: '/api/media/file/hero-original.webp',
    width: 1920,
    height: 1080,
    sizes: {
      thumbnail: { url: '/api/media/file/hero-thumb.webp', width: 320, height: 180 },
      medium: { url: '/api/media/file/hero-medium.webp', width: 800, height: 450 },
      large: { url: 'https://evil.example/tracker.png', width: 1200, height: 675 },
    },
  };

  assert.deepEqual(mediaVariant(media, 'medium'), {
    src: '/api/media/file/hero-medium.webp',
    width: 800,
    height: 450,
  });
  assert.deepEqual(mediaVariant(media, 'thumbnail'), {
    src: '/api/media/file/hero-thumb.webp',
    width: 320,
    height: 180,
  });
  // Untrusted external URL in sizes.large is rejected; falls back to safe sizes.medium.
  assert.deepEqual(mediaVariant(media, 'large'), {
    src: '/api/media/file/hero-medium.webp',
    width: 800,
    height: 450,
  });
  assert.deepEqual(mediaVariant(media), {
    src: '/api/media/file/hero-original.webp',
    width: 1920,
    height: 1080,
  });
});

test('official business showcase dataset bindings and primary menu resolve cleanly', () => {
  const showcaseSite: SiteDescriptor = {
    ...sampleSite,
    themeRuntime: {
      theme: { key: 'apex' },
      bindings: {
        home: { type: 'page', id: 'page-home' },
        about: { type: 'page', id: 'page-about' },
        contact: { type: 'page', id: 'page-contact' },
        demo: { type: 'page', id: 'page-contact' },
        demoForm: { type: 'form', id: 'form-contact' },
      },
    },
  };

  assert.equal(pagePath('page-home', 'home', showcaseSite), '/');
  assert.equal(pagePath('page-about', 'about', showcaseSite), '/about');
  assert.equal(pagePath('page-contact', 'contact', showcaseSite), '/demo');
});
