import { NextRequest, NextResponse } from 'next/server';

const ROOT_DOMAIN = 'kuxtoma.com';
const PROJECT_ID  = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '';

export async function middleware(req: NextRequest) {
  const hostname = req.headers.get('host') ?? '';
  const path     = req.nextUrl.pathname;

  // Only act on *.kuxtoma.com subdomains
  if (!hostname.endsWith(`.${ROOT_DOMAIN}`)) return NextResponse.next();

  // Strip port (local dev) and the root domain to get the subdomain
  const subdomain = hostname
    .replace(/(:\d+)?$/, '')
    .replace(`.${ROOT_DOMAIN}`, '');

  // Skip www and empty
  if (!subdomain || subdomain === 'www') return NextResponse.next();

  // If the path is already under /store/ Next.js can serve it directly —
  // this makes internal store links work without a second lookup.
  if (path.startsWith('/store/')) return NextResponse.next();

  // Resolve subdomain → store slug via Firestore REST API (stores are public-read)
  const firestoreUrl =
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`;

  let slug: string | null = null;
  try {
    const res = await fetch(firestoreUrl, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from:  [{ collectionId: 'stores' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'subdomain' },
              op:    'EQUAL',
              value: { stringValue: subdomain },
            },
          },
          limit: 1,
        },
      }),
    });

    const data: Array<{ document?: { fields?: { slug?: { stringValue?: string } } } }> =
      await res.json();
    slug = data[0]?.document?.fields?.slug?.stringValue ?? null;
  } catch {
    // Network error — fall through and let Next.js 404
  }

  if (!slug) {
    // Unknown subdomain — redirect to main site
    return NextResponse.redirect(new URL(`https://${ROOT_DOMAIN}`));
  }

  // Rewrite transparently: subdomain.kuxtoma.com/[path] → /store/[slug]/[path]
  const rewrite = req.nextUrl.clone();
  rewrite.pathname = `/store/${slug}${path === '/' ? '' : path}`;
  return NextResponse.rewrite(rewrite);
}

export const config = {
  matcher: [
    // Run on all paths except Next.js internals and static files
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
