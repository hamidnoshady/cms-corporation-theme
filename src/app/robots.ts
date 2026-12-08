import type { MetadataRoute } from 'next';
import { deploymentIsPreview, showcaseEnabled, siteOrigin } from '@/lib/cms/client';
import { getSite, isSiteSuspended } from '@/lib/cms/source';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (showcaseEnabled() || deploymentIsPreview()) {
    return {
      rules: [{ userAgent: '*', disallow: '/' }],
    };
  }
  try {
    const site = await getSite();
    if (isSiteSuspended(site)) {
      return {
        rules: [{ userAgent: '*', disallow: '/' }],
      };
    }
  } catch {
    return {
      rules: [{ userAgent: '*', disallow: '/' }],
    };
  }
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/next/', '/search'],
      },
    ],
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
