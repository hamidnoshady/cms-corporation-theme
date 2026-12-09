import { cmsEnabled, cmsGet, cmsPost, CmsError, showcaseEnabled } from '@/lib/cms/client';
import { belongsToSite, getSite } from '@/lib/cms/source';
import type { FormDoc } from '@/lib/cms/types';
import { isLocale } from '@/lib/cms/urls';
import { cmsFormFields, validateCmsFormFields } from '@/lib/integrations/form-schema';
import {
  cmsFormConfigured,
  createFormChallenge,
  verifyFormChallenge,
} from '@/lib/integrations/leads';
import { isPreviewRequest } from '@/lib/security/preview';
import { RateLimiter, rateKey } from '@/lib/security/rate-limit';
import { HttpError, jsonError, privateHeaders, readBody, sameOrigin } from '@/lib/security/http';

export const dynamic = 'force-dynamic';

const perClient = new RateLimiter(10);
const globalLimit = new RateLimiter(120);
const SAFE_FORM_ID = /^[A-Za-z0-9_-]{1,80}$/;

function submissionArrayToRecord(raw: unknown): Record<string, unknown> | null {
  if (!Array.isArray(raw) || raw.length > 50) return null;
  const out: Record<string, unknown> = {};
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const item = entry as { field?: unknown; value?: unknown };
    if (typeof item.field !== 'string' || !item.field) return null;
    out[item.field] = typeof item.value === 'boolean' ? item.value : String(item.value ?? '');
  }
  return out;
}

/**
 * CMS-native Form Builder submission endpoint (docs/themes/cms-api.md §6 forms/form-submissions).
 *
 * Accepts either the theme UI payload (`{ formId, data, challenge, ... }`) or the
 * standard headless Eshobe shape (`{ form, submissionData }`), validates against
 * the tenant's real CMS FormDoc, strips any client-supplied `site`, and forwards
 * to CMS `POST /api/form-submissions`.
 */
export async function POST(request: Request) {
  if (showcaseEnabled()) return jsonError('showcase-read-only', 403);
  if (!sameOrigin(request)) return jsonError('forbidden', 403);
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return jsonError('unsupported_content_type', 415);
  if (!perClient.allow(rateKey(request)) || !globalLimit.allow('global'))
    return jsonError('rate_limited', 429, { 'Retry-After': '60' });
  if (!cmsEnabled() || !cmsFormConfigured()) return jsonError('not_configured', 503);
  if (await isPreviewRequest()) return jsonError('not_configured', 503);

  try {
    const raw: unknown = JSON.parse(await readBody(request));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      return jsonError('invalid_payload', 400);
    const body = raw as Record<string, unknown>;

    // Silent honeypot discard.
    if (typeof body.website === 'string' && body.website.trim()) {
      return Response.json({ ok: true }, { status: 202, headers: privateHeaders });
    }

    const formId =
      typeof body.formId === 'string'
        ? body.formId.trim()
        : typeof body.form === 'string'
          ? body.form.trim()
          : '';
    if (!SAFE_FORM_ID.test(formId)) return jsonError('invalid_form', 400);

    // Theme UI submissions include a timed HMAC challenge; direct headless
    // `{ form, submissionData }` calls still pass sameOrigin + rate limits + schema checks.
    const isThemeSubmission = body.data !== undefined || body.challenge !== undefined;
    if (isThemeSubmission) {
      if (!verifyFormChallenge(body.challenge)) {
        return Response.json(
          { ok: false, error: 'challenge_expired', challenge: createFormChallenge() },
          { status: 400, headers: privateHeaders },
        );
      }
      if (body.consent !== true) {
        return Response.json(
          { ok: false, errors: { consent: 'required' } },
          { status: 422, headers: privateHeaders },
        );
      }
    }

    const site = await getSite();
    const locale = isLocale(body.locale) ? body.locale : (site.defaultLocale ?? 'fa');

    let form: FormDoc;
    try {
      form = await cmsGet<FormDoc>(`/api/forms/${encodeURIComponent(formId)}`, {
        locale,
        fallbackLocale: 'false',
        depth: 1,
      });
    } catch (error) {
      if (error instanceof CmsError && [403, 404].includes(error.status ?? 0)) {
        return jsonError('invalid_form', 400);
      }
      throw error;
    }

    if (!form?.id || !belongsToSite(form, site)) {
      return jsonError('invalid_form', 400);
    }

    const fields = cmsFormFields(form);
    const rawData =
      body.data !== undefined ? body.data : submissionArrayToRecord(body.submissionData);
    if (!rawData) return jsonError('invalid_payload', 400);

    const { submissionData, errors } = validateCmsFormFields(rawData, fields);
    if (Object.keys(errors).length) {
      return Response.json({ ok: false, errors }, { status: 422, headers: privateHeaders });
    }

    // Never pass `site` in the payload: Eshobe CMS derives `site` from `form.site`.
    const upstream = await cmsPost<{ doc?: { id?: string }; id?: string }>(
      '/api/form-submissions',
      {
        form: form.id,
        submissionData,
      },
    );

    const id = upstream?.doc?.id ?? upstream?.id ?? null;
    if (!id) {
      return jsonError('delivery_failed', 502);
    }

    return Response.json(
      {
        ok: true,
        id,
      },
      { status: 201, headers: privateHeaders },
    );
  } catch (err) {
    if (err instanceof CmsError) {
      if (err.status === 403) return jsonError('showcase-read-only', 403);
      if (err.status === 429) return jsonError('rate_limited', 429, { 'Retry-After': '60' });
      if (err.status === 400 || err.status === 422) return jsonError('invalid_payload', 400);
      return jsonError('delivery_failed', 502);
    }
    return jsonError(
      'request_failed',
      err instanceof HttpError ? err.status : err instanceof SyntaxError ? 400 : 503,
    );
  }
}
