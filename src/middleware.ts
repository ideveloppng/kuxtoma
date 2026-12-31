import { NextRequest, NextResponse } from 'next/server';
import { CUSTOM_DOMAIN_PLANS } from './lib/planAccess';

const ROOT_DOMAIN = 'kuxtoma.com';
const PROJECT_ID  = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '';
const DOCUMENTS_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const FIRESTORE_URL = `${DOCUMENTS_URL}:runQuery`;

type FirestoreDoc = { document?: { fields?: Record<string, { stringValue?: string }> } };

async function queryStore(filters: object[]): Promise<FirestoreDoc[]> {
  const res = await fetch(FIRESTORE_URL, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from:  [{ collectionId: 'stores' }],
        where: filters.length === 1
          ? { fieldFilter: filters[0] }
          : { compositeFilter: { op: 'AND', filters: filters.map((f) => ({ fieldFilter: f })) } },
        limit: 1,
      },
    }),
  });
  return res.json() as Promise<FirestoreDoc[]>;
}

/** Has an admin switched subscriptions off? Then every shop may use its own domain. */
async function subscriptionsOff(): Promise<boolean> {
  const res = await fetch(`${DOCUMENTS_URL}/platformConfig/subscriptions`, { cache: 'no-store' });
  if (!res.ok) return false; // never set, so subscriptions are on
  const doc = await res.json() as { fields?: { enabled?: { booleanValue?: boolean } } };
  return doc.fields?.enabled?.booleanValue === false;
}

export async function middleware(req: NextRequest) {
  const hostname = req.headers.get('host') ?? '';
  const path     = req.nextUrl.pathname;

  // Skip Next.js internals early for all hostname types
  if (path.startsWith('/_next/') || path === '/favicon.ico') return NextResponse.next();

  // ── 1. *.kuxtoma.com subdomain routing (Growth plan) ────────────────────────
  if (hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    const subdomain = hostname.replace(/(:\d+)?$/, '').replace(`.${ROOT_DOMAIN}`, '');

    if (!subdomain || subdomain === 'www') return NextResponse.next();
    if (path.startsWith('/store/'))         return NextResponse.next();

    let slug: string | null = null;
    try {
      const data = await queryStore([{
        field: { fieldPath: 'subdomain' },
        op:    'EQUAL',
        value: { stringValue: subdomain },
      }]);
      slug = data[0]?.document?.fields?.slug?.stringValue ?? null;
    } catch { /* fall through → 404 */ }

    if (!slug) return NextResponse.redirect(new URL(`https://${ROOT_DOMAIN}`));

    const rewrite = req.nextUrl.clone();
    // Client-side navigation on a subdomain prefixes the slug into the path
    // (e.g. /chopkwik/shop). Strip it so we don't double it in the rewrite.
    let subPath = path === '/' ? '' : path;
    if (subPath === `/${slug}` || subPath.startsWith(`/${slug}/`)) {
      subPath = subPath.slice(slug.length + 1);
    }
    rewrite.pathname = `/store/${slug}${subPath}`;
    return NextResponse.rewrite(rewrite);
  }

  // ── 2. Custom domain routing (Premium plan) ──────────────────────────────────
  const bare = hostname.replace(/(:\d+)?$/, '');

  // Ignore the root domain itself and localhost
  if (bare === ROOT_DOMAIN || bare === `www.${ROOT_DOMAIN}` || bare === 'localhost') {
    return NextResponse.next();
  }

  // Already rewritten — pass through
  if (path.startsWith('/store/')) return NextResponse.next();

  let slug: string | null = null;
  try {
    const domain = { field: { fieldPath: 'customDomain' }, op: 'EQUAL', value: { stringValue: bare } };
    let data = await queryStore([
      domain,
      { field: { fieldPath: 'plan' }, op: 'IN', value: { arrayValue: { values: CUSTOM_DOMAIN_PLANS.map((p) => ({ stringValue: p })) } } },
    ]);
    // A shop on a paid plan always wins the address; the rest only count while subscriptions are off
    if (!data[0]?.document && await subscriptionsOff()) {
      data = await queryStore([
        domain,
        { field: { fieldPath: 'customDomainStatus' }, op: 'EQUAL', value: { stringValue: 'active' } },
      ]);
    }
    slug = data[0]?.document?.fields?.slug?.stringValue ?? null;
  } catch { /* fall through */ }

  if (!slug) return NextResponse.next();

  const rewrite = req.nextUrl.clone();
  // Same slug-dedup fix for custom domains
  let customPath = path === '/' ? '' : path;
  if (customPath === `/${slug}` || customPath.startsWith(`/${slug}/`)) {
    customPath = customPath.slice(slug.length + 1);
  }
  rewrite.pathname = `/store/${slug}${customPath}`;
  return NextResponse.rewrite(rewrite);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
