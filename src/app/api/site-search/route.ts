import { NextRequest, NextResponse } from 'next/server';
import {
  getContentEntries,
  isSiteSuspended,
  loadSnapshot,
  searchContent,
} from '@/lib/cms/source';
import {
  buildQuickSuggestions,
  buildSearchIndex,
  filterSearchItems,
} from '@/lib/cms/search';
import { isLocale } from '@/lib/cms/urls';
import { privateHeaders } from '@/lib/security/http';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawLocale = sp.get('locale');
    const rawQuery = (sp.get('q') ?? '').slice(0, 120);
    const locale = isLocale(rawLocale) ? rawLocale : undefined;

    const snap = await loadSnapshot(locale);
    if (isSiteSuspended(snap.site)) {
      return NextResponse.json(
        { query: rawQuery.trim(), results: [], suggestions: [] },
        { headers: privateHeaders },
      );
    }

    const query = rawQuery.trim();
    const [cmsPosts, customGroups] = await Promise.all([
      query && !snap.demo ? searchContent(query, snap) : Promise.resolve([]),
      Promise.all(
        snap.contentTypes
          .filter((ct) => ct.hasArchive !== false)
          .slice(0, 6)
          .map(async (contentType) => ({
            contentType,
            entries: await getContentEntries(contentType, snap),
          })),
      ),
    ]);

    const index = buildSearchIndex(snap, cmsPosts, customGroups);
    const results = query ? filterSearchItems(index, query, 12) : [];
    const suggestions = buildQuickSuggestions(index, 6);

    return NextResponse.json(
      { query, results, suggestions },
      {
        headers: {
          'Cache-Control': 'private, max-age=15',
          'X-Content-Type-Options': 'nosniff',
          'X-Robots-Tag': 'noindex',
        },
      },
    );
  } catch {
    return NextResponse.json(
      { query: '', results: [], suggestions: [], error: 'search_unavailable' },
      { status: 503, headers: privateHeaders },
    );
  }
}
