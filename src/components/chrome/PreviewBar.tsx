'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/lib/cms/types';
import { getDict } from '@/lib/i18n/dict';
import { Badge } from '@/components/ui/badge';

export function PreviewBar({ locale }: { locale: Locale }) {
  const router = useRouter();
  const t = getDict(locale);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [router]);

  // A full navigation is required: this route clears an HttpOnly preview grant.
  return (
    <aside className="preview-bar py-1.5">
      <Badge variant="outline" className="border-current/30 text-current">
        {t.preview}
      </Badge>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- This handler clears an HttpOnly cookie. */}
      <a href="/next/exit-preview" className="py-2 text-sm underline underline-offset-4">
        {t.exitPreview}
      </a>
    </aside>
  );
}
