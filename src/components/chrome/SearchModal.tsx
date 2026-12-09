'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowUpRight,
  BookOpen,
  CornerDownLeft,
  FileText,
  Layers,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { formatNumber } from '@eshobe/site-runtime';
import type { Locale } from '@/lib/cms/types';
import type { SearchItem, SearchItemKind } from '@/lib/cms/search';
import { getDict } from '@/lib/i18n/dict';
import { localePath } from '@/lib/cms/urls';
import type { NavLink } from './Header';

type SearchApiResponse = {
  query: string;
  results: Omit<SearchItem, 'keywords'>[];
  suggestions: Omit<SearchItem, 'keywords'>[];
};

function KindIcon({ kind }: { kind: SearchItemKind }) {
  if (kind === 'post') return <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />;
  if (kind === 'entry') return <Layers size={15} strokeWidth={1.5} aria-hidden="true" />;
  return <FileText size={15} strokeWidth={1.5} aria-hidden="true" />;
}

export function SearchModal({
  open,
  onOpenChange,
  locale,
  defaultLocale,
  nav,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: Locale;
  defaultLocale: Locale;
  nav: NavLink[];
}) {
  const t = getDict(locale);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Omit<SearchItem, 'keywords'>[]>([]);
  const [suggestionsState, setSuggestionsState] = useState<{
    locale: Locale;
    items: Omit<SearchItem, 'keywords'>[];
  } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const suggestions = suggestionsState?.locale === locale ? suggestionsState.items : [];
  const hasSuggestionsForLocale = suggestionsState?.locale === locale;

  const resetSearchState = useCallback(() => {
    setQuery('');
    setResults([]);
    setActiveIndex(0);
    setLoading(false);
  }, []);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        resetSearchState();
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, resetSearchState],
  );

  const handleQueryChange = useCallback((nextValue: string) => {
    setQuery(nextValue);
    if (!nextValue.trim()) {
      setResults([]);
      setLoading(false);
      setActiveIndex(0);
    } else {
      setLoading(true);
    }
  }, []);

  const fallbackSuggestions = useMemo<Omit<SearchItem, 'keywords'>[]>(
    () =>
      nav.slice(0, 6).map((item, i) => ({
        id: `nav-${i}-${item.href}`,
        kind: 'page' as const,
        title: item.label,
        description: item.description,
        href: item.href,
      })),
    [nav],
  );

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        handleOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleOpenChange]);

  // Focus input and lazily fetch locale quick suggestions when opened
  useEffect(() => {
    if (!open) return;

    const focusTimer = setTimeout(() => inputRef.current?.focus(), 20);

    if (!hasSuggestionsForLocale) {
      const controller = new AbortController();
      void (async () => {
        try {
          const res = await fetch(`/api/site-search?locale=${encodeURIComponent(locale)}`, {
            signal: controller.signal,
          });
          if (!res.ok) return;
          const data = (await res.json()) as SearchApiResponse;
          if (!controller.signal.aborted && Array.isArray(data.suggestions)) {
            setSuggestionsState({ locale, items: data.suggestions });
          }
        } catch {
          /* Fallback nav suggestions already shown */
        }
      })();
      return () => {
        clearTimeout(focusTimer);
        controller.abort();
      };
    }

    return () => clearTimeout(focusTimer);
  }, [open, locale, hasSuggestionsForLocale]);

  // Live debounced search
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/site-search?q=${encodeURIComponent(trimmed)}&locale=${encodeURIComponent(locale)}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error('search_failed');
        const data = (await res.json()) as SearchApiResponse;
        if (!controller.signal.aborted) {
          setResults(Array.isArray(data.results) ? data.results : []);
          setActiveIndex(0);
          setLoading(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setLoading(false);
        }
      }
    }, 160);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, locale]);

  const trimmed = query.trim();
  const displayItems = trimmed
    ? results
    : suggestions.length > 0
      ? suggestions
      : fallbackSuggestions;

  const navigateTo = useCallback(
    (href: string) => {
      handleOpenChange(false);
      router.push(href);
    },
    [handleOpenChange, router],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (displayItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % displayItems.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (displayItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + displayItems.length) % displayItems.length);
      }
    } else if (event.key === 'Enter') {
      const selected = displayItems[activeIndex];
      if (selected) {
        event.preventDefault();
        navigateTo(selected.href);
      } else if (trimmed) {
        event.preventDefault();
        navigateTo(
          `${localePath('/search', locale, defaultLocale)}?q=${encodeURIComponent(trimmed)}`,
        );
      }
    }
  };

  const kindLabel = (item: Omit<SearchItem, 'keywords'>) => {
    if (item.section) return item.section;
    if (item.kind === 'post') return t.searchTypePost;
    if (item.kind === 'entry') return t.searchTypeEntry;
    return t.searchTypePage;
  };

  const fullSearchHref = trimmed
    ? `${localePath('/search', locale, defaultLocale)}?q=${encodeURIComponent(trimmed)}`
    : localePath('/search', locale, defaultLocale);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[8vh] z-50 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--background)] text-[var(--foreground)] shadow-[var(--shadow-lg)] duration-200 sm:top-[14vh] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          <DialogPrimitive.Title className="sr-only">{t.search}</DialogPrimitive.Title>

          {/* Search input bar */}
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-4">
            <span className="inline-flex shrink-0 text-[var(--muted)]" aria-hidden="true">
              {loading ? (
                <Loader2 size={18} strokeWidth={1.5} className="animate-spin" />
              ) : (
                <Search size={18} strokeWidth={1.5} />
              )}
            </span>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.searchPlaceholder}
              aria-label={t.search}
              autoComplete="off"
              spellCheck={false}
              className="h-14 w-full min-w-0 bg-transparent text-[15px] text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {trimmed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleQueryChange('');
                    inputRef.current?.focus();
                  }}
                  aria-label={t.searchClear}
                  className="inline-flex h-8 shrink-0 items-center rounded-[var(--radius-sm)] px-2 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)]"
                >
                  {t.searchClearShort}
                </button>
                <span aria-hidden="true" className="h-4 w-px shrink-0 bg-[var(--border)]" />
              </>
            )}
            <DialogPrimitive.Close
              aria-label={t.close}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] transition-colors hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)]"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Results / Quick links body */}
          <div className="max-h-[min(56vh,400px)] overflow-y-auto p-2">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="t-caption text-[var(--muted)]">
                {trimmed
                  ? loading
                    ? t.searchSearching
                    : `${formatNumber(results.length, locale)} ${t.searchResultsCount}`
                  : t.searchQuickLinks}
              </span>
            </div>

            {trimmed && !loading && results.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="t-body-sm text-[var(--muted)]">{t.searchNoResults}</p>
              </div>
            ) : (
              <ul role="listbox" aria-label={t.search} className="space-y-0.5">
                {displayItems.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={item.id}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                    >
                      <Link
                        href={item.href}
                        onClick={() => handleOpenChange(false)}
                        className={`group flex items-start justify-between gap-3 rounded-[var(--radius-md)] px-3 py-3 transition-colors duration-150 ${
                          isActive
                            ? 'bg-[var(--background-soft-2)] text-[var(--foreground)]'
                            : 'text-[var(--foreground-body)] hover:bg-[var(--background-soft-2)]'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <span
                            className={`mt-0.5 shrink-0 transition-colors ${
                              isActive ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'
                            }`}
                          >
                            <KindIcon kind={item.kind} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-medium leading-snug text-[var(--foreground)]">
                                {item.title}
                              </span>
                              <span className="shrink-0 text-[11px] font-medium text-[var(--muted)]">
                                {kindLabel(item)}
                              </span>
                            </div>
                            {item.description && (
                              <p className="mt-1 line-clamp-1 text-xs text-[var(--muted)]">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <span
                          className={`mt-0.5 shrink-0 text-[var(--muted)] transition-opacity ${
                            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          aria-hidden="true"
                        >
                          <CornerDownLeft size={14} strokeWidth={1.5} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Modal footer with keyboard hints & full search page link */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--background-soft)] px-4 py-2.5 text-xs text-[var(--muted)]">
            <div className="hidden items-center gap-4 sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <kbd className="t-mono rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 text-[11px] text-[var(--foreground-body)]">
                  ↑↓
                </kbd>
                <span>{t.searchHintNavigate}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="t-mono rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 text-[11px] text-[var(--foreground-body)]">
                  ↵
                </kbd>
                <span>{t.searchHintOpen}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="t-mono rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 text-[11px] text-[var(--foreground-body)]">
                  Esc
                </kbd>
                <span>{t.searchHintClose}</span>
              </span>
            </div>
            <Link
              href={fullSearchHref}
              onClick={() => handleOpenChange(false)}
              className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-[var(--foreground-body)] transition-colors hover:text-[var(--foreground)]"
            >
              <span>{t.searchViewAll}</span>
              <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
