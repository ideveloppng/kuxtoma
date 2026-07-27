import { withSentryConfig } from '@sentry/nextjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
      },
    ],
  },
  async rewrites() {
    // afterFiles only runs when no real filesystem route matches — but that
    // check happens BEFORE Next.js tries dynamic routes, only AFTER static
    // ones. So a literal top-level directory like /vendor is safe for its
    // own static pages (/vendor, /vendor/plan), but a DYNAMIC route nested
    // under it (/vendor/plan/upgrade/[planId]) is still dynamic and still
    // gets checked against afterFiles first — so without exclusion, a
    // request like /vendor/plan/upgrade/premium gets misread as "slug,
    // path=plan/upgrade/premium" and rewritten into nothing (404). Every
    // top-level app/ directory needs to be excluded here, not just the
    // ones that currently happen to have a dynamic sub-route, since adding
    // a new dynamic route under any of them later would silently break the
    // same way otherwise.
    const RESERVED_SLUGS = 'store|vendor|admin|influencer|api|legal|contact|partners';
    return {
      afterFiles: [
        // Sub-pages: /:slug/checkout, /:slug/product/123, etc.
        {
          source: `/:slug((?!(?:${RESERVED_SLUGS})(?:/|$))[^/]+)/:path*`,
          destination: '/store/:slug/:path*',
        },
        // Storefront home: /:slug
        {
          source: `/:slug((?!(?:${RESERVED_SLUGS})(?:/|$))[^/]+)`,
          destination: '/store/:slug',
        },
      ],
    };
  },
};

export default withSentryConfig(nextConfig, {
  // Sentry org + project — set these in Vercel environment variables
  org:     process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Source map upload — only runs when SENTRY_AUTH_TOKEN is set (CI / Vercel)
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Suppress CLI noise in local dev
  silent: !process.env.CI,

  // Tree-shake Sentry debug logging from production bundle
  disableLogger: true,

  // Automatically instrument Next.js data fetching
  automaticVercelMonitors: true,
});
