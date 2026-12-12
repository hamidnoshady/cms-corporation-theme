import type { Locale, ResponsiveFontSizeBreakpoint, ResponsiveFontSizeValue } from './types';

export type TypographyRoleConfig = {
  key: 'displaySize' | 'headingSize' | 'bodySize' | 'navSize';
  cssVar: string;
  min: number;
  max: number;
  defaultValue: { desktop: number; tablet: number; mobile: number };
};

export const TYPOGRAPHY_ROLES: readonly TypographyRoleConfig[] = [
  {
    key: 'displaySize',
    cssVar: '--fs-display',
    min: 28,
    max: 96,
    defaultValue: { desktop: 72, tablet: 52, mobile: 38 },
  },
  {
    key: 'headingSize',
    cssVar: '--fs-h2',
    min: 18,
    max: 56,
    defaultValue: { desktop: 34, tablet: 28, mobile: 24 },
  },
  {
    key: 'bodySize',
    cssVar: '--fs-body',
    min: 13,
    max: 24,
    defaultValue: { desktop: 16, tablet: 16, mobile: 15 },
  },
  {
    key: 'navSize',
    cssVar: '--fs-nav',
    min: 12,
    max: 20,
    defaultValue: { desktop: 14, tablet: 14, mobile: 15 },
  },
] as const;

const ALLOWED_LOCALES: readonly Locale[] = ['fa', 'en'] as const;

function validPx(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return Math.round(value * 100) / 100;
}

function resolveDevices(
  input: ResponsiveFontSizeBreakpoint | undefined,
  fallback: { desktop: number; tablet: number; mobile: number },
  min: number,
  max: number,
) {
  const desktop = validPx(input?.desktop, min, max) ?? fallback.desktop;
  const tablet = validPx(input?.tablet, min, max) ?? desktop;
  const mobile = validPx(input?.mobile, min, max) ?? tablet;
  return { desktop, tablet, mobile };
}

/**
 * Generates validated responsive typography CSS rules from `themeRuntime.settings`
 * per Eshobe CMS `themes/manifest-and-settings.md` (`type: "responsiveFontSize"`).
 *
 * Legacy scalar numbers (e.g. percent values like `100`) are explicitly ignored
 * and never reinterpreted as px.
 */
export function responsiveFontSizeCss(
  settings: Record<string, unknown> | null | undefined,
): string {
  if (!settings || typeof settings !== 'object') return '';

  const baseDesktop: string[] = [];
  const baseTablet: string[] = [];
  const baseMobile: string[] = [];

  const localeDesktop: Record<Locale, string[]> = { fa: [], en: [] };
  const localeTablet: Record<Locale, string[]> = { fa: [], en: [] };
  const localeMobile: Record<Locale, string[]> = { fa: [], en: [] };

  for (const role of TYPOGRAPHY_ROLES) {
    const raw = settings[role.key];
    // Never reinterpret a legacy percent scalar number or string as px.
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;

    const value = raw as Partial<ResponsiveFontSizeValue>;
    if (value.unit !== undefined && value.unit !== 'px') continue;

    const baseDesktopPx = validPx(value.desktop, role.min, role.max);
    if (baseDesktopPx === null) continue;

    const base = resolveDevices(
      { desktop: baseDesktopPx, tablet: value.tablet, mobile: value.mobile },
      role.defaultValue,
      role.min,
      role.max,
    );

    baseDesktop.push(`${role.cssVar}:${base.desktop}px;`);
    if (base.tablet !== base.desktop) baseTablet.push(`${role.cssVar}:${base.tablet}px;`);
    if (base.mobile !== base.tablet) baseMobile.push(`${role.cssVar}:${base.mobile}px;`);

    if (value.locales && typeof value.locales === 'object' && !Array.isArray(value.locales)) {
      for (const loc of ALLOWED_LOCALES) {
        const override = value.locales[loc];
        if (!override || typeof override !== 'object' || Array.isArray(override)) continue;
        const resolved = resolveDevices(override, base, role.min, role.max);
        if (resolved.desktop !== base.desktop) {
          localeDesktop[loc].push(`${role.cssVar}:${resolved.desktop}px;`);
        }
        if (resolved.tablet !== base.tablet) {
          localeTablet[loc].push(`${role.cssVar}:${resolved.tablet}px;`);
        }
        if (resolved.mobile !== base.mobile) {
          localeMobile[loc].push(`${role.cssVar}:${resolved.mobile}px;`);
        }
      }
    }
  }

  const chunks: string[] = [];
  if (baseDesktop.length) chunks.push(`:root{${baseDesktop.join('')}}`);
  for (const loc of ALLOWED_LOCALES) {
    if (localeDesktop[loc].length) {
      chunks.push(`:root[lang="${loc}"]{${localeDesktop[loc].join('')}}`);
    }
  }

  const tabletRules: string[] = [];
  if (baseTablet.length) tabletRules.push(`:root{${baseTablet.join('')}}`);
  for (const loc of ALLOWED_LOCALES) {
    if (localeTablet[loc].length) {
      tabletRules.push(`:root[lang="${loc}"]{${localeTablet[loc].join('')}}`);
    }
  }
  if (tabletRules.length) {
    chunks.push(`@media (max-width:1023px){${tabletRules.join('')}}`);
  }

  const mobileRules: string[] = [];
  if (baseMobile.length) mobileRules.push(`:root{${baseMobile.join('')}}`);
  for (const loc of ALLOWED_LOCALES) {
    if (localeMobile[loc].length) {
      mobileRules.push(`:root[lang="${loc}"]{${localeMobile[loc].join('')}}`);
    }
  }
  if (mobileRules.length) {
    chunks.push(`@media (max-width:767px){${mobileRules.join('')}}`);
  }

  return chunks.join('');
}
