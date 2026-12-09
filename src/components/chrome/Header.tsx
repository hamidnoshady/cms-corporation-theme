'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ChevronDown, Globe, Menu, Moon, Search, Sun } from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';
import { getDict } from '@/lib/i18n/dict';
import { localePath } from '@/lib/cms/urls';
import type { Locale, NavTreeItem } from '@/lib/cms/types';
import { SearchModal } from './SearchModal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

export type NavLink = {
  key?: string;
  label: string;
  href: string;
  description?: string;
  newTab?: boolean;
  event?: 'demo_cta' | 'onboarding_click';
  children?: NavTreeItem[];
};

function isLinkActive(currentPath: string | null, href: string): boolean {
  if (!currentPath) return false;
  const cleanHref = href.split(/[?#]/)[0];
  if (cleanHref === '/' || cleanHref === '/en' || cleanHref === '/fa') {
    return currentPath === cleanHref;
  }
  return currentPath === cleanHref || currentPath.startsWith(`${cleanHref}/`);
}

export function Header({
  name,
  logo,
  lightLogo,
  darkLogo,
  compactLogo,
  nav,
  locale,
  defaultLocale,
  locales,
}: {
  name: string;
  logo: string | null;
  lightLogo?: string | null;
  darkLogo?: string | null;
  compactLogo?: string | null;
  nav: NavLink[];
  cta?: NavLink;
  locale: Locale;
  defaultLocale: Locale;
  locales: Locale[];
}) {
  const t = getDict(locale);
  const { resolvedTheme, toggleTheme } = useTheme();
  const path = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const activeLogoLight = lightLogo ?? logo;
  const activeLogoDark = darkLogo ?? logo;
  const mobileLogo = compactLogo ?? activeLogoDark ?? activeLogoLight;

  const themeToggleLabel = resolvedTheme === 'dark' ? t.switchToLight : t.switchToDark;
  const altLocale: Locale = locale === 'fa' ? 'en' : 'fa';
  const altLocaleHref = localePath(path || '/', altLocale, defaultLocale);

  return (
    <>
      <header className="site-header">
        <div className="page-shell flex h-16 items-center justify-between gap-4 sm:gap-6">
          {/* Start: Brand wordmark + Desktop primary navigation aligned to page grid */}
          <div className="flex min-w-0 items-center gap-6 lg:gap-8">
            <Link
              href={localePath('/', locale, defaultLocale)}
              className="wordmark shrink-0 whitespace-nowrap text-[var(--foreground)] transition-opacity duration-200 hover:opacity-80"
              aria-label={`${name} — ${t.home}`}
            >
              {activeLogoLight ? (
                <>
                  <Image
                    unoptimized
                    referrerPolicy="no-referrer"
                    src={activeLogoLight}
                    alt=""
                    width={28}
                    height={28}
                    className="hidden h-7 w-auto max-w-24 object-contain sm:block dark:hidden"
                  />
                  {activeLogoDark && (
                    <Image
                      unoptimized
                      referrerPolicy="no-referrer"
                      src={activeLogoDark}
                      alt=""
                      width={28}
                      height={28}
                      className="hidden h-7 w-auto max-w-24 object-contain sm:dark:block"
                    />
                  )}
                  {mobileLogo && (
                    <Image
                      unoptimized
                      referrerPolicy="no-referrer"
                      src={mobileLogo}
                      alt=""
                      width={26}
                      height={26}
                      className="h-6 w-auto max-w-20 object-contain sm:hidden"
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
              <span className="truncate">{name}</span>
            </Link>

            {nav.length > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="hidden h-4 w-px shrink-0 bg-[var(--border)] lg:block"
                />
                <nav aria-label={t.menu} className="hidden items-center gap-1 lg:flex">
                  {nav.map((item, i) => {
                    const active = isLinkActive(path, item.href);
                    if (item.children && item.children.length > 0) {
                      const childActive =
                        active || item.children.some((c) => isLinkActive(path, c.href));
                      return (
                        <DropdownMenu key={item.key ?? `${item.href}-${i}`}>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              data-active={childActive ? 'true' : undefined}
                              className={`group relative inline-flex h-16 items-center gap-1.5 whitespace-nowrap px-3 t-nav transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--accent)] ${
                                childActive
                                  ? 'text-[var(--foreground)] after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:bg-[var(--foreground)]'
                                  : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                              }`}
                            >
                              <span>{item.label}</span>
                              <ChevronDown
                                size={14}
                                strokeWidth={1.5}
                                aria-hidden="true"
                                className="transition-transform duration-200 group-data-[state=open]:rotate-180"
                              />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align={locale === 'fa' ? 'end' : 'start'}
                            sideOffset={0}
                            className="min-w-[13.5rem] rounded-t-none border-t-0"
                          >
                            <DropdownMenuItem asChild>
                              <Link
                                href={item.href}
                                className="font-medium text-[var(--foreground)]"
                                target={item.newTab ? '_blank' : undefined}
                                rel={item.newTab ? 'noopener noreferrer' : undefined}
                              >
                                {item.label}
                              </Link>
                            </DropdownMenuItem>
                            {item.children.map((child) => (
                              <DropdownMenuItem key={child.key} asChild>
                                <Link
                                  href={child.href}
                                  className="text-[var(--muted)] hover:text-[var(--foreground)]"
                                  target={child.newTab ? '_blank' : undefined}
                                  rel={child.newTab ? 'noopener noreferrer' : undefined}
                                >
                                  {child.label}
                                </Link>
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      );
                    }

                    return (
                      <Link
                        key={item.key ?? `${item.href}-${i}`}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        target={item.newTab ? '_blank' : undefined}
                        rel={item.newTab ? 'noopener noreferrer' : undefined}
                        className={`relative inline-flex h-16 items-center whitespace-nowrap px-3 t-nav transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--accent)] ${
                          active
                            ? 'text-[var(--foreground)] after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:bg-[var(--foreground)]'
                            : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </>
            )}
          </div>

          {/* End: Compact flush utility controls (Modal search, Light/Dark icon, Locale, Mobile menu) */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t.search}
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] transition-colors duration-200 hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Search size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={themeToggleLabel}
              title={themeToggleLabel}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] transition-colors duration-200 hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Sun size={18} strokeWidth={1.5} aria-hidden="true" className="hidden dark:block" />
              <Moon size={18} strokeWidth={1.5} aria-hidden="true" className="block dark:hidden" />
            </button>

            {locales.length > 1 && (
              <>
                <span
                  aria-hidden="true"
                  className="mx-1 hidden h-4 w-px bg-[var(--border)] lg:block"
                />
                <a
                  href={altLocaleHref}
                  hrefLang={altLocale}
                  lang={altLocale}
                  aria-label={locale === 'fa' ? 'Switch to English' : 'تغییر زبان به فارسی'}
                  className="hidden h-11 items-center justify-center whitespace-nowrap rounded-[var(--radius-md)] px-2.5 text-[13px] font-medium text-[var(--muted)] transition-colors duration-200 hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] lg:inline-flex"
                >
                  {locale === 'fa' ? 'EN' : 'فارسی'}
                </a>
              </>
            )}

            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label={t.openMenu}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] transition-colors duration-200 hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] lg:hidden"
                >
                  <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </SheetTrigger>
              <SheetContent
                side={locale === 'fa' ? 'left' : 'right'}
                closeLabel={t.close}
                className="flex flex-col justify-between overflow-y-auto p-0"
              >
                <div>
                  <SheetHeader className="min-h-16 justify-center border-b border-[var(--border)] px-6 py-3 pe-16">
                    <SheetTitle className="flex items-center gap-2.5 text-base font-semibold">
                      <span className="brand-mark scale-90" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="truncate">{name}</span>
                    </SheetTitle>
                    <SheetDescription className="sr-only">{t.menu}</SheetDescription>
                  </SheetHeader>

                  <nav
                    aria-label={t.menu}
                    className="divide-y divide-[var(--border)] border-b border-[var(--border)] px-6"
                  >
                    {nav.map((item, i) => {
                      const active = isLinkActive(path, item.href);
                      if (item.children && item.children.length > 0) {
                        return (
                          <Accordion
                            key={item.key ?? `${item.href}-${i}`}
                            type="single"
                            collapsible
                          >
                            <AccordionItem value={item.key ?? `nav-${i}`} className="border-b-0">
                              <AccordionTrigger className="min-h-12 py-3 text-[15px] font-medium text-[var(--foreground)] hover:no-underline">
                                {item.label}
                              </AccordionTrigger>
                              <AccordionContent className="pb-3 pe-0 ps-4">
                                <div className="flex flex-col gap-0.5 border-s border-[var(--border)] ps-3">
                                  <Link
                                    href={item.href}
                                    onClick={() => setSheetOpen(false)}
                                    className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--foreground)] transition-colors hover:text-[var(--accent)]"
                                  >
                                    {item.label}
                                  </Link>
                                  {item.children.map((child) => (
                                    <Link
                                      key={child.key}
                                      href={child.href}
                                      onClick={() => setSheetOpen(false)}
                                      className="inline-flex min-h-11 items-center text-sm text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
                                    >
                                      {child.label}
                                    </Link>
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        );
                      }

                      return (
                        <Link
                          key={item.key ?? `${item.href}-${i}`}
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setSheetOpen(false)}
                          className={`flex min-h-12 items-center justify-between py-2 text-[15px] font-medium transition-colors ${
                            active
                              ? 'text-[var(--foreground)]'
                              : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                          }`}
                        >
                          <span>{item.label}</span>
                          {active && (
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-[var(--foreground)]"
                            />
                          )}
                        </Link>
                      );
                    })}
                  </nav>
                </div>

                {/* Mobile drawer footer utility strip */}
                <div className="border-t border-[var(--border)] bg-[var(--background-soft)] px-6 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSheetOpen(false);
                        setTimeout(() => setSearchOpen(true), 80);
                      }}
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-2.5 text-sm font-medium text-[var(--foreground-body)] transition-colors hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)]"
                    >
                      <Search size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>{t.search}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label={themeToggleLabel}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] transition-colors hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)]"
                      >
                        <Sun
                          size={18}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="hidden dark:block"
                        />
                        <Moon
                          size={18}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="block dark:hidden"
                        />
                      </button>

                      {locales.length > 1 && (
                        <a
                          href={altLocaleHref}
                          hrefLang={altLocale}
                          lang={altLocale}
                          aria-label={
                            locale === 'fa' ? 'Switch to English' : 'تغییر زبان به فارسی'
                          }
                          onClick={() => setSheetOpen(false)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)]"
                        >
                          <Globe size={15} strokeWidth={1.5} aria-hidden="true" />
                          <span>{locale === 'fa' ? 'EN' : 'فارسی'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <SearchModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        locale={locale}
        defaultLocale={defaultLocale}
        nav={nav}
      />
    </>
  );
}
