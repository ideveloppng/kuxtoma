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
      // afterFiles only runs when no real filesystem route matches,
      // so /admin, /vendor, /influencer, /api, etc. are never affected.
      afterFiles: [
        // Sub-pages: /:slug/checkout, /:slug/product/123, etc.
        {
          source: '/:slug/:path*',
          destination: '/store/:slug/:path*',
        },
        // Storefront home: /:slug
        {
          source: '/:slug',
          destination: '/store/:slug',
        },
      ],
    };
  },
};

export default nextConfig;
