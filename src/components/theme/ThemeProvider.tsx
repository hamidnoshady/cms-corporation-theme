'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';

export type ThemePref = 'light' | 'dark' | 'system';

type Context = {
  theme: ThemePref;
  resolvedTheme: 'light' | 'dark';
  setTheme: (value: ThemePref) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<Context | null>(null);

const subscribe = (callback: () => void) => {
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
};

function applyThemeToDocument(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function ThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme: ThemePref;
  children: React.ReactNode;
}) {
  const [theme, updateTheme] = useState<ThemePref>(initialTheme);
  const systemDark = useSyncExternalStore(
    subscribe,
    () => matchMedia('(prefers-color-scheme: dark)').matches,
    () => true,
  );

  const isDark = theme === 'dark' || (theme === 'system' && systemDark);
  const resolvedTheme: 'light' | 'dark' = isDark ? 'dark' : 'light';

  useEffect(() => {
    applyThemeToDocument(isDark);
  }, [isDark]);

  const setTheme = useCallback((value: ThemePref) => {
    updateTheme(value);
    const nextDark =
      value === 'dark' ||
      (value === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    applyThemeToDocument(nextDark);
    document.cookie = `apex-theme=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('Missing ThemeProvider');
  return context;
}
