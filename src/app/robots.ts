import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: [
        '/',
        '/vendor/register',
        '/influencer/register',
        '/store/',
      ],
      disallow: [
        '/admin/',
        '/vendor/',       // blocks all vendor dashboard pages; /vendor/register is allowed above
        '/influencer/commissions/',
        '/influencer/profile/',
        '/influencer/settings/',
        '/influencer/support/',
        '/api/',
        // Store-specific private pages
        '/store/*/account/',
        '/store/*/auth/',
        '/store/*/checkout/',
        '/store/*/orders/',
        '/store/*/track/',
      ],
    },
    sitemap: 'https://kuxtoma.com/sitemap.xml',
  };
}
