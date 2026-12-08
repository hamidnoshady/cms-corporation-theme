import Link from 'next/link';
import { Check } from 'lucide-react';
import { formatDate, formatPrice } from '@eshobe/site-runtime';
import { getCatalogue } from '@/lib/integrations/pricing';
import { getDict } from '@/lib/i18n/dict';
import { localePath, safeHref, setting } from '@/lib/cms/urls';
import type { Snapshot } from '@/lib/cms/types';
import { GsapSection } from '@/components/motion/GsapMotion';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export async function PublishedPricing({ snap }: { snap: Snapshot }) {
  const t = getDict(snap.locale);
  const catalogue = await getCatalogue(snap.locale);
  const demo = localePath('/demo', snap.locale, snap.site.defaultLocale);

  if (!catalogue)
    return (
      <GsapSection className="page-shell pb-16">
        <Card data-gsap-item className="bg-[var(--background-soft)] p-2 md:p-6">
          <CardHeader>
            <CardTitle className="t-h2">{t.pricingUnavailable}</CardTitle>
            <CardDescription className="t-body mt-2 max-w-2xl">
              {t.pricingNote}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button asChild size="lg">
              <Link href={demo}>{t.quote}</Link>
            </Button>
          </CardFooter>
        </Card>
      </GsapSection>
    );

  const accountHref = safeHref(setting(snap.site, 'ownerSignupHref', snap.locale));

  return (
    <GsapSection className="page-shell pb-16">
      <p className="t-caption mb-6 text-[var(--muted)]" data-gsap="section-heading">
        {t.publishedPricing}
      </p>
      <div className="grid gap-6 lg:grid-cols-3">
        {catalogue.plans.map((plan) => (
          <Card key={plan.id} data-gsap-item className="flex flex-col">
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <CardDescription>{plan.description}</CardDescription>
              <p className="t-h2 mt-4 tabular-nums">
                {formatPrice(plan.amountMinor, plan.currency, snap.locale)}
              </p>
              <p className="t-body-sm text-[var(--muted)]">{plan.period}</p>
            </CardHeader>
            <CardContent className="flex-1">
              <Separator className="mb-5" />
              <ul className="space-y-3">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 t-body-sm">
                    <Check
                      size={16}
                      strokeWidth={1.75}
                      className="mt-1 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button asChild variant="outline" className="w-full">
                <Link
                  href={accountHref ?? demo}
                  data-analytics-event={accountHref ? 'onboarding_click' : 'demo_cta'}
                >
                  {accountHref ? t.start : t.quote}
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
      <p className="t-body-sm mt-6 text-[var(--muted)]">{catalogue.taxNote}</p>
      <p className="t-body-sm mt-3 text-[var(--muted)]">
        {t.updated}:{' '}
        <time dateTime={catalogue.publishedAt}>
          {formatDate(catalogue.publishedAt, snap.locale)}
        </time>{' '}
        ·{' '}
        <a
          href={catalogue.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-[var(--foreground)]"
        >
          {t.source}
        </a>
      </p>
    </GsapSection>
  );
}
