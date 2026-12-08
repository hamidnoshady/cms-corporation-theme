'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import type { Locale } from '@/lib/cms/types';
import { Button } from '@/components/ui/button';

const subscribe = () => () => {};

export function Announcement({
  text,
  href,
  locale,
}: {
  text: string;
  href: string | null;
  locale: Locale;
}) {
  const [dismissed, dismiss] = useState(false);
  const saved = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return sessionStorage.getItem('apex-announcement') === text;
      } catch {
        return false;
      }
    },
    () => false,
  );
  if (dismissed || saved) return null;
  return (
    <div className="border-b border-[var(--border)] bg-[var(--background-soft-2)]">
      <div className="page-shell flex items-center justify-center gap-4 py-1">
        <p className="t-body-sm py-2 text-[var(--foreground-body)]">
          {href ? (
            <Link href={href} className="underline underline-offset-4 hover:text-[var(--accent)]">
              {text}
            </Link>
          ) : (
            text
          )}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={locale === 'fa' ? 'بستن اطلاعیه' : 'Dismiss announcement'}
          onClick={() => {
            try {
              sessionStorage.setItem('apex-announcement', text);
            } catch {}
            dismiss(true);
          }}
        >
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
