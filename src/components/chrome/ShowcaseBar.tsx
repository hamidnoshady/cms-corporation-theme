import { Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getDict } from '@/lib/i18n/dict';
import type { Locale } from '@/lib/cms/types';

export function ShowcaseBar({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <aside
      role="status"
      aria-label={t.showcaseBadge}
      className="border-b border-[var(--border)] bg-[var(--background-soft-2)]"
    >
      <div className="page-shell flex flex-wrap items-center justify-center gap-3 py-2 text-center text-xs text-[var(--foreground-body)]">
        <Badge variant="accent">
          <Info size={13} strokeWidth={1.75} aria-hidden="true" />
          {t.showcaseBadge}
        </Badge>
        <span className="text-[var(--muted)]">{t.showcaseNotice}</span>
      </div>
    </aside>
  );
}
