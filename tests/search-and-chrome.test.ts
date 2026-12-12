import test from 'node:test';
import assert from 'node:assert/strict';
import { demoContentEntries, demoSnapshot } from '../src/lib/demo/content';
import {
  buildQuickSuggestions,
  buildSearchIndex,
  filterSearchItems,
  normalizeSearchText,
} from '../src/lib/cms/search';
import { groupFooterColumns } from '../src/lib/cms/footer';

test('normalizeSearchText normalizes Arabic/Persian glyphs and Latin case', () => {
  assert.equal(normalizeSearchText('  بيزاميز  كافه '), 'بیزامیز کافه');
  assert.equal(normalizeSearchText('Shift\u200CClosing'), 'shift closing');
});

test('site search indexes pages, posts, and custom entries and ranks title matches first', () => {
  const snapEn = demoSnapshot('en');
  const indexEn = buildSearchIndex(
    snapEn,
    [],
    [{ contentType: snapEn.contentTypes[0], entries: demoContentEntries('en') }],
  );

  assert.ok(indexEn.length >= 9, 'expected pages + posts + custom guide entries');

  const pricingHits = filterSearchItems(indexEn, 'pricing');
  assert.ok(pricingHits.length >= 1);
  assert.equal(pricingHits[0].href, '/en/pricing');

  const printerHits = filterSearchItems(indexEn, 'printer');
  assert.ok(printerHits.length >= 2);
  assert.ok(printerHits.some((item) => item.kind === 'post'));
  assert.ok(printerHits.some((item) => item.kind === 'entry'));

  const noHits = filterSearchItems(indexEn, 'zzzznonexistentterm');
  assert.deepEqual(noHits, []);

  // Persian normalization test (Arabic kaf/yeh matches Persian title)
  const snapFa = demoSnapshot('fa');
  const indexFa = buildSearchIndex(
    snapFa,
    [],
    [{ contentType: snapFa.contentTypes[0], entries: demoContentEntries('fa') }],
  );
  const faHits = filterSearchItems(indexFa, 'چاپگر');
  assert.ok(faHits.length >= 1);

  const quick = buildQuickSuggestions(indexFa, 6);
  assert.equal(quick.length, 6);
  assert.ok(quick.some((item) => item.kind === 'page'));
});

test('groupFooterColumns organizes flat and nested footer links cleanly without dropping links', () => {
  const flatLinks = [
    { label: 'Features', href: '/en/features' },
    { label: 'Restaurants', href: '/en/restaurants' },
    { label: 'Pricing', href: '/en/pricing' },
    { label: 'About', href: '/en/about' },
    { label: 'Blog', href: '/en/blog' },
    { label: 'Search', href: '/en/search' },
    { label: 'Demo', href: '/en/demo' },
    { label: 'Privacy', href: '/en/privacy' },
  ];
  const columns = groupFooterColumns(flatLinks, 'en');
  assert.equal(columns.length, 3);
  const totalCount = columns.reduce((sum, col) => sum + col.links.length, 0);
  assert.equal(totalCount, flatLinks.length);

  // Nested CMS menu preserves explicit groups
  const nested = groupFooterColumns(
    [
      {
        key: 'p',
        label: 'Platform',
        href: '/features',
        children: [{ key: 'p1', label: 'POS', href: '/restaurants', children: [] }],
      },
      { key: 'c', label: 'Contact', href: '/demo' },
    ],
    'en',
  );
  assert.equal(nested.length, 2);
  assert.equal(nested[0].title, 'Platform');
  assert.equal(nested[0].links.length, 2);
  assert.equal(nested[1].links[0].label, 'Contact');
});

test('demo snapshot defaults to dark theme', () => {
  assert.equal(demoSnapshot('fa').site.themeRuntime?.settings?.defaultTheme, 'dark');
  assert.equal(demoSnapshot('en').site.themeRuntime?.settings?.defaultTheme, 'dark');
});
