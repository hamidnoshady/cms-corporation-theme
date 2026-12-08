'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight, ChevronDown, Menu, Monitor, Moon, Search, Sun } from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';
import { getDict } from '@/lib/i18n/dict';
import { localePath } from '@/lib/cms/urls';
import type { Locale, NavTreeItem } from '@/lib/cms/types';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Separator } from '@/components/ui/separator';

export type NavLink = {
  key?: string;
  label: string;
  href: string;
  description?: string;
  newTab?: boolean;
  event?: 'demo_cta' | 'onboarding_click';
  children?: NavTreeItem[];
};

export function Header({
  name,
  logo,
  lightLogo,
  darkLogo,
  compactLogo,
  nav,
  cta,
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
  cta: NavLink;
  locale: Locale;
  defaultLocale: Locale;
  locales: Locale[];
}) {
  const t = getDict(locale);
  const { theme, setTheme } = useTheme();
  const path = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeLogoLight = lightLogo ?? logo;
  const activeLogoDark = darkLogo ?? logo;
  const mobileLogo = compactLogo ?? activeLogoLight;

  const renderPreferences = (idPrefix: string) => (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={theme}
        onValueChange={(value) => setTheme(value as 'light' | 'dark' | 'system')}
      >
        <SelectTrigger
          id={`${idPrefix}-theme`}
          aria-label={t.theme}
          className="h-11 w-[112px] border-[var(--border)] bg-[var(--background)] text-[13px] font-medium"
        >
          <SelectValue placeholder={t.theme} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="light">
            <span className="inline-flex items-center gap-2">
              <Sun size={14} strokeWidth={1.5} aria-hidden="true" />
              {t.light}
            </span>
          </SelectItem>
          <SelectItem value="dark">
            <span className="inline-flex items-center gap-2">
              <Moon size={14} strokeWidth={1.5} aria-hidden="true" />
              {t.dark}
            </span>
          </SelectItem>
          <SelectItem value="system">
            <span className="inline-flex items-center gap-2">
              <Monitor size={14} strokeWidth={1.5} aria-hidden="true" />
              {t.system}
            </span>
          </SelectItem>
        </SelectContent>
      </Select>
      {locales.length > 1 && (
        <Button asChild variant="ghost" size="sm">
          <a
            href={localePath(path, locale === 'fa' ? 'en' : 'fa', defaultLocale)}
            hrefLang={locale === 'fa' ? 'en' : 'fa'}
            lang={locale === 'fa' ? 'en' : 'fa'}
            aria-label={locale === 'fa' ? 'Switch to English' : 'تغییر زبان به فارسی'}
            onClick={() => setSheetOpen(false)}
          >
            {locale === 'fa' ? 'EN' : 'فارسی'}
          </a>
        </Button>
      )}
    </div>
  );

  return (
    <header className="site-header">
      <div className="page-shell flex h-16 items-center justify-between gap-4" data-wide="true">
        <Link
          href={localePath('/', locale, defaultLocale)}
          className="wordmark shrink-0 whitespace-nowrap"
          aria-label={`${name} — ${t.home}`}
        >
          {activeLogoLight ? (
            <>
              <Image
                unoptimized
                referrerPolicy="no-referrer"
                src={activeLogoLight}
                alt=""
                width={32}
                height={32}
                className="hidden h-8 w-auto max-w-28 object-contain sm:block dark:hidden"
              />
              {activeLogoDark && (
                <Image
                  unoptimized
                  referrerPolicy="no-referrer"
                  src={activeLogoDark}
                  alt=""
                  width={32}
                  height={32}
                  className="hidden h-8 w-auto max-w-28 object-contain sm:dark:block"
                />
              )}
              {mobileLogo && (
                <Image
                  unoptimized
                  referrerPolicy="no-referrer"
                  src={mobileLogo}
                  alt=""
                  width={28}
                  height={28}
                  className="h-7 w-auto max-w-20 object-contain sm:hidden"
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

        <nav aria-label={t.menu} className="hidden lg:flex items-center gap-1">
          {nav.map((item, i) =>
            item.children && item.children.length > 0 ? (
              <DropdownMenu key={item.key ?? `${item.href}-${i}`}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="t-nav gap-1.5">
                    {item.label}
                    <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={locale === 'fa' ? 'end' : 'start'}>
                  <DropdownMenuItem asChild>
                    <Link
                      href={item.href}
                      className="font-medium"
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
                        target={child.newTab ? '_blank' : undefined}
                        rel={child.newTab ? 'noopener noreferrer' : undefined}
                      >
                        {child.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                key={item.key ?? `${item.href}-${i}`}
                asChild
                variant="ghost"
                className="t-nav"
              >
                <Link
                  href={item.href}
                  aria-current={path === item.href ? 'page' : undefined}
                  target={item.newTab ? '_blank' : undefined}
                  rel={item.newTab ? 'noopener noreferrer' : undefined}
                >
                  {item.label}
                </Link>
              </Button>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
          >
            <Link
              href={localePath('/search', locale, defaultLocale)}
              aria-label={t.search}
            >
              <Search size={18} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </Button>
          <div className="hidden lg:block">{renderPreferences('desktop')}</div>
          <Button asChild className="hidden sm:inline-flex">
            <Link href={cta.href} data-analytics-event={cta.event}>
              {cta.label}
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </Button>

          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label={t.openMenu}
              >
                <Menu size={22} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side={locale === 'fa' ? 'left' : 'right'}
              closeLabel={t.close}
              className="flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <SheetHeader>
                  <SheetTitle>{name}</SheetTitle>
                  <SheetDescription className="sr-only">{t.menu}</SheetDescription>
                </SheetHeader>
                <nav aria-label={t.menu} className="mt-6 flex flex-col gap-1">
                  {nav.map((item, i) =>
                    item.children && item.children.length > 0 ? (
                      <Accordion key={item.key ?? `${item.href}-${i}`} type="single" collapsible>
                        <AccordionItem value={item.key ?? `nav-${i}`} className="border-b-0">
                          <AccordionTrigger className="py-3 text-sm font-medium">
                            {item.label}
                          </AccordionTrigger>
                          <AccordionContent className="pb-2 pe-0 ps-4">
                            <div className="flex flex-col gap-1">
                              <Button asChild variant="ghost" className="justify-start">
                                <Link href={item.href} onClick={() => setSheetOpen(false)}>
                                  {item.label}
                                </Link>
                              </Button>
                              {item.children.map((child) => (
                                <Button
                                  key={child.key}
                                  asChild
                                  variant="ghost"
                                  className="justify-start text-[var(--muted)]"
                                >
                                  <Link href={child.href} onClick={() => setSheetOpen(false)}>
                                    {child.label}
                                  </Link>
                                </Button>
                              ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    ) : (
                      <Button
                        key={item.key ?? `${item.href}-${i}`}
                        asChild
                        variant="ghost"
                        className="h-12 justify-start text-base"
                      >
                        <Link
                          href={item.href}
                          aria-current={path === item.href ? 'page' : undefined}
                          onClick={() => setSheetOpen(false)}
                        >
                          {item.label}
                        </Link>
                      </Button>
                    ),
                  )}
                  <Button asChild variant="ghost" className="h-12 justify-start text-base">
                    <Link
                      href={localePath('/search', locale, defaultLocale)}
                      onClick={() => setSheetOpen(false)}
                    >
                      <Search size={16} strokeWidth={1.5} aria-hidden="true" />
                      {t.search}
                    </Link>
                  </Button>
                </nav>
                <div className="mt-6">
                  <Button asChild size="lg" className="w-full">
                    <Link
                      href={cta.href}
                      data-analytics-event={cta.event}
                      onClick={() => setSheetOpen(false)}
                    >
                      {cta.label}
                      <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
              <div className="pt-6">
                <Separator className="mb-6" />
                {renderPreferences('mobile')}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
