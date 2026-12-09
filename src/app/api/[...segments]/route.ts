import { proxyGet, proxyMutate } from '@/lib/cms/proxy';

export const dynamic = 'force-dynamic';

/**
 * Catch-all API proxy for CMS-owned paths (when proxiesApi: true).
 * Whitelisting is enforced inside proxyGet; mutating methods are refused
 * (returning 403 showcase-read-only in showcase mode per showcases.md §5).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ segments: string[] }> },
) {
  const { segments } = await params;
  return proxyGet(request, segments);
}

export async function HEAD(
  request: Request,
  { params }: { params: Promise<{ segments: string[] }> },
) {
  const { segments } = await params;
  return proxyGet(request, segments);
}

export function POST() {
  return proxyMutate();
}

export function PUT() {
  return proxyMutate();
}

export function PATCH() {
  return proxyMutate();
}

export function DELETE() {
  return proxyMutate();
}
