import Link from 'next/link';
import { headers } from 'next/headers';
import { FileQuestion } from 'lucide-react';
import { getDict } from '@/lib/i18n/dict';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function NotFound() {
  const locale = (await headers()).get('x-apex-locale') === 'en' ? 'en' : 'fa';
  const t = getDict(locale);

  return (
    <section className="page-shell py-24">
      <Card className="mx-auto max-w-xl">
        <CardHeader className="gap-3">
          <FileQuestion
            size={28}
            strokeWidth={1.5}
            className="text-[var(--muted)]"
            aria-hidden="true"
          />
          <CardTitle className="t-display-2">{t.unavailable}</CardTitle>
          <CardDescription className="t-lead">{t.unavailableBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg">
            <Link href={locale === 'en' ? '/en' : '/'}>{t.home}</Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
