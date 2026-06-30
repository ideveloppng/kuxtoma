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
    return {
      // afterFiles only runs when no real filesystem route matches, so
      // /admin, /vendor, /influencer, /api, etc. are never affected — those
      // are literal top-level directories, checked before afterFiles.
      // /store is the one exception: app/store/[slug] is itself a DYNAMIC
      // route, and Next.js checks afterFiles rewrites *before* dynamic
      // routes — so a direct request to /store/<slug> (e.g. from the
      // subdomain middleware's rewrite target) would otherwise get
      // double-rewritten to /store/store/<slug> by this same rule and 404.
      // The negative lookahead excludes "store" from ever matching :slug.
      // [^/]+ (not .*) keeps :slug constrained to one segment — .* matches
      // across "/" too, which let "store/whatever" slip through as a whole.
      afterFiles: [
        // Sub-pages: /:slug/checkout, /:slug/product/123, etc.
        {
          source: '/:slug((?!store(?:/|$))[^/]+)/:path*',
          destination: '/store/:slug/:path*',
        },
        // Storefront home: /:slug
        {
          source: '/:slug((?!store(?:/|$))[^/]+)',
          destination: '/store/:slug',
        },
      ],
    };
  },
};

export default nextConfig;
