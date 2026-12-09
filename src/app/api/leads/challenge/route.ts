import { showcaseEnabled } from '@/lib/cms/client';
import {
  cmsFormConfigured,
  createChallenge,
  createFormChallenge,
  leadConfigured,
} from '@/lib/integrations/leads';
import { RateLimiter, rateKey } from '@/lib/security/rate-limit';
import { jsonError, privateHeaders } from '@/lib/security/http';

const limiter = new RateLimiter(40);

export function GET(request: Request) {
  if (showcaseEnabled()) return jsonError('showcase-read-only', 403);
  const mode = new URL(request.url).searchParams.get('mode');
  const useCms = mode === 'cms' || (!leadConfigured() && cmsFormConfigured());
  if (!useCms && !leadConfigured()) return jsonError('not_configured', 503);
  if (useCms && !cmsFormConfigured()) return jsonError('not_configured', 503);
  if (!limiter.allow(rateKey(request)))
    return jsonError('rate_limited', 429, { 'Retry-After': '60' });
  const token = useCms ? createFormChallenge() : createChallenge();
  return Response.json({ token }, { headers: privateHeaders });
}
