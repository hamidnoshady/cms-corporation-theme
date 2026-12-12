import { PauseCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getDict } from '@/lib/i18n/dict';
import type { Locale } from '@/lib/cms/types';

export function HoldingState({
  siteName,
  status,
  locale,
}: {
  siteName: string;
  status: string;
  locale: Locale;
}) {
  const t = getDict(locale);
  const archived = status === 'archived';
  return (
    <section className="page-shell flex min-h-[65vh] items-center justify-center py-20">
      <Card className="w-full max-w-lg text-center">
        <CardHeader className="items-center gap-3 pb-4">
          <PauseCircle
            size={32}
            strokeWidth={1.5}
            className="text-[var(--muted)]"
            aria-hidden="true"
          />
          <Badge variant="outline">{siteName}</Badge>
          <CardTitle className="t-h2">{archived ? t.siteArchived : t.siteSuspended}</CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription className="t-body">
            {archived ? t.siteArchivedBody : t.siteSuspendedBody}
          </CardDescription>
        </CardContent>
      </Card>
    </section>
  );
}
