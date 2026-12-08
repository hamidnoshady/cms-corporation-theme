import Link from 'next/link';
import { formatDate } from '@eshobe/site-runtime';
import { getDict } from '@/lib/i18n/dict';
import { localePath } from '@/lib/cms/urls';
import type { Locale } from '@/lib/cms/types';
import type { NavLink } from './Header';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';

export function Footer({
  name,
  note,
  nav,
  locale,
  defaultLocale,
  showLocales,
}: {
  name: string;
  note: string;
  nav: NavLink[];
  locale: Locale;
  defaultLocale: Locale;
  showLocales: boolean;
}) {
  const t = getDict(locale);
  const flatNav = nav.flatMap((item) => [item, ...(item.children ?? [])]);

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--background-soft)]">
      <div className="page-shell py-12 md:py-16">
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <Link
              href={localePath('/', locale, defaultLocale)}
              className="t-h3 inline-flex min-h-11 items-center text-[var(--foreground)]"
            >
              {name}
            </Link>
            {note && <p className="t-body-sm mt-3 max-w-sm text-[var(--muted)]">{note}</p>}
          </div>
          <div>
            <h2 className="t-caption text-[var(--muted)]">{t.navigation}</h2>
            <nav aria-label={t.navigation} className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1">
              {flatNav.map((link, i) => (
                <Link
                  key={link.key ?? `${link.href}-${i}`}
                  href={link.href}
                  target={link.newTab ? '_blank' : undefined}
                  rel={link.newTab ? 'noopener noreferrer' : undefined}
                  className="t-body-sm inline-flex min-h-11 items-center text-[var(--foreground-body)] transition-colors hover:text-[var(--foreground)] hover:underline underline-offset-4"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
        <Separator className="mt-12" />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 t-body-sm text-[var(--muted)]">
          <p>
            © {formatDate(new Date(), locale, { year: 'numeric' })} {name}. {t.copyright}
          </p>
          {showLocales && (
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <a href={localePath('/', 'fa', defaultLocale)} lang="fa" hrefLang="fa">
                  فارسی
                </a>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <a href={localePath('/', 'en', defaultLocale)} lang="en" hrefLang="en">
                  English
                </a>
              </Button>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
