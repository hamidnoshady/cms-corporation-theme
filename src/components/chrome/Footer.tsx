import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { formatDate } from '@eshobe/site-runtime';
import { getDict } from '@/lib/i18n/dict';
import { localePath } from '@/lib/cms/urls';
import { groupFooterColumns } from '@/lib/cms/footer';
import type { Locale } from '@/lib/cms/types';
import type { NavLink } from './Header';

export function Footer({
  name,
  note,
  logo,
  lightLogo,
  darkLogo,
  nav,
  cta,
  locale,
  defaultLocale,
  showLocales,
}: {
  name: string;
  note: string;
  logo?: string | null;
  lightLogo?: string | null;
  darkLogo?: string | null;
  nav: NavLink[];
  cta?: NavLink;
  locale: Locale;
  defaultLocale: Locale;
  showLocales: boolean;
}) {
  const t = getDict(locale);
  const columns = groupFooterColumns(nav, locale);
  const activeLogoLight = lightLogo ?? logo ?? null;
  const activeLogoDark = darkLogo ?? logo ?? null;

  const gridColsClass =
    columns.length >= 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : columns.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2';

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--background-soft)]">
      <div className="page-shell py-14 md:py-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand column */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div>
              <Link
                href={localePath('/', locale, defaultLocale)}
                className="wordmark inline-flex text-[var(--foreground)] transition-opacity duration-200 hover:opacity-80"
                aria-label={`${name} — ${t.home}`}
              >
                {activeLogoLight ? (
                  <>
                    <Image
                      unoptimized
                      referrerPolicy="no-referrer"
                      src={activeLogoLight}
                      alt=""
                      width={26}
                      height={26}
                      className="h-6 w-auto max-w-24 object-contain dark:hidden"
                    />
                    {activeLogoDark && (
                      <Image
                        unoptimized
                        referrerPolicy="no-referrer"
                        src={activeLogoDark}
                        alt=""
                        width={26}
                        height={26}
                        className="hidden h-6 w-auto max-w-24 object-contain dark:block"
                      />
                    )}
                  </>
                ) : (
                  <span className="brand-mark" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                )}
                <span>{name}</span>
              </Link>

              {note && (
                <p className="t-body-sm mt-4 max-w-sm text-[var(--muted)]">{note}</p>
              )}

              {cta && (
                <div className="mt-6">
                  <Link
                    href={cta.href}
                    data-analytics-event={cta.event}
                    className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--foreground)] transition-colors duration-200 hover:text-[var(--accent)]"
                  >
                    <span>{cta.label}</span>
                    <ArrowUpRight
                      size={15}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:group-hover:-translate-x-0.5"
                    />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Structured navigation columns */}
          {columns.length > 0 && (
            <nav
              aria-label={t.navigation}
              className={`grid gap-8 sm:gap-10 lg:col-span-7 ${gridColsClass}`}
            >
              {columns.map((column, colIdx) => (
                <div key={`${column.title}-${colIdx}`} className="min-w-0">
                  <h2 className="t-caption text-[var(--foreground)]">{column.title}</h2>
                  <ul className="mt-4 flex flex-col gap-0.5">
                    {column.links.map((link, i) => (
                      <li key={link.key ?? `${link.href}-${i}`}>
                        <Link
                          href={link.href}
                          target={link.newTab ? '_blank' : undefined}
                          rel={link.newTab ? 'noopener noreferrer' : undefined}
                          className="t-body-sm inline-flex min-h-10 items-center text-[var(--muted)] transition-colors duration-200 hover:text-[var(--foreground)]"
                        >
                          <span className="truncate">{link.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>

        {/* Bottom hairline bar */}
        <div className="mt-12 flex flex-col gap-4 border-t border-[var(--border)] pt-6 sm:mt-16 sm:flex-row sm:items-center sm:justify-between">
          <p className="t-body-sm text-[var(--muted)]">
            © {formatDate(new Date(), locale, { year: 'numeric' })} {name}. {t.copyright}
          </p>

          {showLocales && (
            <div className="flex items-center gap-1" aria-label={t.language}>
              <a
                href={localePath('/', 'fa', defaultLocale)}
                lang="fa"
                hrefLang="fa"
                aria-current={locale === 'fa' ? 'true' : undefined}
                className={`inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-2.5 text-[13px] transition-colors duration-200 hover:bg-[var(--background-soft-2)] ${
                  locale === 'fa'
                    ? 'font-medium text-[var(--foreground)]'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                فارسی
              </a>
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                ·
              </span>
              <a
                href={localePath('/', 'en', defaultLocale)}
                lang="en"
                hrefLang="en"
                aria-current={locale === 'en' ? 'true' : undefined}
                className={`inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-2.5 text-[13px] transition-colors duration-200 hover:bg-[var(--background-soft-2)] ${
                  locale === 'en'
                    ? 'font-medium text-[var(--foreground)]'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                English
              </a>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
