import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHOWCASE_DATASETS = {
  'cafe-menu': 'store',
  architecture: 'portfolio',
  retail: 'store',
  portfolio: 'portfolio',
  business: 'business',
};

const VALID_SITE_TYPES = new Set(['business', 'portfolio', 'store']);
const VALID_LOCALES = new Set(['fa', 'en']);
const VALID_RADII = new Set(['none', 'sm', 'md', 'lg']);
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const PLATFORM_ENV_KEYS = new Set([
  'ESHOBE_CMS_URL',
  'ESHOBE_API_KEY',
  'ESHOBE_REVALIDATE_SECRET',
  'ESHOBE_SITE_ID',
  'ESHOBE_SITE_DOMAIN',
  'ESHOBE_PUBLIC_ORIGIN',
  'ESHOBE_SHOWCASE',
  'ESHOBE_SHOWCASE_DATASET',
  'ESHOBE_DEFAULT_LOCALE',
  'NODE_ENV',
  'PORT',
  'HOSTNAME',
]);

/**
 * Validate an `eshobe.theme.json` manifest object against the Eshobe CMS v1
 * theme & showcase contract (`docs/themes/manifest-and-settings.md` + `showcases.md §7`).
 */
export function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return ['Manifest must be a JSON object'];
  }

  if (manifest.contractVersion !== 1) {
    errors.push(`contractVersion must be 1 (got ${String(manifest.contractVersion)})`);
  }
  if (typeof manifest.key !== 'string' || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(manifest.key)) {
    errors.push('key must be a lowercase slug (2–63 chars)');
  }
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) {
    errors.push('name is required');
  }
  if (typeof manifest.nameFa !== 'string' || !manifest.nameFa.trim()) {
    errors.push('nameFa is required');
  }

  if (
    !Array.isArray(manifest.siteTypes) ||
    manifest.siteTypes.length === 0 ||
    !manifest.siteTypes.every((t) => VALID_SITE_TYPES.has(t))
  ) {
    errors.push('siteTypes must be a non-empty subset of business|portfolio|store');
  }

  if (
    !Array.isArray(manifest.locales) ||
    manifest.locales.length === 0 ||
    !manifest.locales.every((l) => VALID_LOCALES.has(l))
  ) {
    errors.push('locales must be a non-empty subset of fa|en');
  }

  // Showcase declaration CI gate (docs/themes/showcases.md §7)
  const showcase = manifest.showcase;
  if (!showcase || typeof showcase !== 'object' || Array.isArray(showcase)) {
    errors.push('showcase.dataset is required');
  } else {
    const datasetKey = showcase.dataset;
    const expectedType = SHOWCASE_DATASETS[datasetKey];
    if (!expectedType) {
      errors.push(`unknown showcase.dataset: ${String(datasetKey)}`);
    } else if (!Array.isArray(manifest.siteTypes) || !manifest.siteTypes.includes(expectedType)) {
      errors.push(`showcase.dataset ${datasetKey} requires siteTypes to include ${expectedType}`);
    }
  }

  // Design tokens
  const design = manifest.design;
  if (!design || typeof design !== 'object') {
    errors.push('design defaults are required');
  } else {
    for (const colorKey of ['primary', 'accent', 'background', 'foreground']) {
      if (typeof design[colorKey] !== 'string' || !HEX_COLOR.test(design[colorKey])) {
        errors.push(`design.${colorKey} must be a valid hex color`);
      }
    }
    if (!VALID_RADII.has(design.radius)) {
      errors.push('design.radius must be one of none|sm|md|lg');
    }
    if (
      typeof design.lineHeight !== 'number' ||
      design.lineHeight < 1.4 ||
      design.lineHeight > 2.4
    ) {
      errors.push('design.lineHeight must be a number between 1.4 and 2.4');
    }
  }

  // Build & deployment
  const build = manifest.build;
  if (!build || typeof build !== 'object') {
    errors.push('build configuration is required');
  } else {
    if (typeof build.healthCheckPath !== 'string' || !build.healthCheckPath.startsWith('/')) {
      errors.push('build.healthCheckPath must start with /');
    }
    if (!Number.isInteger(build.port) || build.port < 1 || build.port > 65535) {
      errors.push('build.port must be a valid TCP port');
    }
  }

  const deployment = manifest.deployment;
  if (deployment?.strategy === 'registry_image') {
    if (deployment.registryProvider !== 'ghcr') {
      errors.push('deployment.registryProvider must be ghcr for registry_image strategy');
    }
    if (
      typeof deployment.registryImageRepository !== 'string' ||
      !/^ghcr\.io\/[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(deployment.registryImageRepository)
    ) {
      errors.push(
        'deployment.registryImageRepository must be a lowercase ghcr.io/<owner>/<repo> path',
      );
    }
  }

  // Content slots
  if (!Array.isArray(manifest.contentSlots) || manifest.contentSlots.length === 0) {
    errors.push('contentSlots must declare at least the required home slot');
  } else {
    const slotKeys = new Set();
    let hasHome = false;
    for (const slot of manifest.contentSlots) {
      if (!slot || typeof slot.key !== 'string' || !slot.key.trim()) {
        errors.push('every contentSlot must have a non-empty key');
        continue;
      }
      if (slotKeys.has(slot.key)) {
        errors.push(`duplicate contentSlot key: ${slot.key}`);
      }
      slotKeys.add(slot.key);
      if (slot.key === 'home' && slot.type === 'page') hasHome = true;
    }
    if (!hasHome) {
      errors.push('contentSlots must include a home slot of type page');
    }
  }

  // Env declarations must never claim platform-reserved variables
  if (Array.isArray(manifest.env)) {
    const envKeys = new Set();
    for (const entry of manifest.env) {
      if (!entry || typeof entry.key !== 'string' || !/^[A-Z][A-Z0-9_]{1,63}$/.test(entry.key)) {
        errors.push(`invalid env key: ${String(entry?.key)}`);
        continue;
      }
      if (PLATFORM_ENV_KEYS.has(entry.key)) {
        errors.push(
          `env key ${entry.key} is platform-owned and must not be declared as tenant env`,
        );
      }
      if (envKeys.has(entry.key)) {
        errors.push(`duplicate env key: ${entry.key}`);
      }
      envKeys.add(entry.key);
    }
  }

  // Responsive font size settings validation
  if (manifest.settings && typeof manifest.settings === 'object') {
    for (const [key, setting] of Object.entries(manifest.settings)) {
      if (setting?.type !== 'responsiveFontSize') continue;
      if (setting.unit !== 'px') {
        errors.push(`settings.${key}.unit must be "px"`);
      }
      if (
        typeof setting.min !== 'number' ||
        typeof setting.max !== 'number' ||
        setting.min >= setting.max
      ) {
        errors.push(`settings.${key} must declare numeric min < max`);
      }
      if (typeof setting.step !== 'number' || setting.step <= 0) {
        errors.push(`settings.${key}.step must be a positive number`);
      }
      for (const bp of ['desktop', 'tablet', 'mobile']) {
        const val = setting.default?.[bp];
        if (typeof val !== 'number' || val < setting.min || val > setting.max) {
          errors.push(
            `settings.${key}.default.${bp} must be within [${setting.min}, ${setting.max}]`,
          );
        }
      }
    }
  }

  return errors;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const manifestPath = path.resolve(process.cwd(), 'eshobe.theme.json');
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const errors = validateManifest(raw);
  if (errors.length > 0) {
    console.error('eshobe.theme.json validation failed:');
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log(
    `PASS eshobe.theme.json (key=${raw.key}, dataset=${raw.showcase.dataset}, slots=${raw.contentSlots.length})`,
  );
}
