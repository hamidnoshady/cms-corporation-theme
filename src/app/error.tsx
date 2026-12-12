'use client';

import { AlertCircle } from 'lucide-react';
import { getDict } from '@/lib/i18n/dict';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const locale =
    typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'fa';
  const t = getDict(locale);

  return (
    <section className="page-shell py-24" role="alert">
      <Card className="mx-auto max-w-xl">
        <CardHeader className="gap-3">
          <AlertCircle
            size={28}
            strokeWidth={1.5}
            className="text-[var(--danger)]"
            aria-hidden="true"
          />
          <CardTitle className="t-display-2">{t.error}</CardTitle>
          <CardDescription className="t-lead">{t.errorBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" size="lg" onClick={reset}>
            {t.retry}
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
