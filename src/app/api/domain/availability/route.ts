import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';

const STANDARD_TLDS = ['.store', '.shop'] as const;

type CheckResult = 'available' | 'taken' | 'in_use' | 'error';

// Uses RDAP — the public domain registration protocol (no API key required).
// 404 = domain not registered (available), 200/403 = registered (taken).
async function checkRdap(domain: string): Promise<'available' | 'taken' | 'error'> {
  try {
    const res = await fetch(
      `https://rdap.org/domain/${encodeURIComponent(domain)}`,
      {
        redirect: 'follow',
        headers: { Accept: 'application/rdap+json' },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (res.status === 404) return 'available';
    if (res.status === 200 || res.status === 403) return 'taken';
    return 'error';
  } catch {
    return 'error';
  }
}

async function checkOne(domain: string): Promise<CheckResult> {
  // Check Firestore first — domains already claimed on our platform
  try {
    const db = getAdminDb();
    const existing = await db.collection('stores').where('customDomain', '==', domain).limit(1).get();
    if (!existing.empty) return 'in_use';
  } catch {
    return 'error';
  }

  const result = await checkRdap(domain);
  return result;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;

  // ── Mode 1: check a name against standard TLDs (.store / .shop) ──────────
  const name = params.get('name')?.trim().toLowerCase().replace(/^https?:\/\//i, '');
  if (name) {
    if (!/^[a-z0-9][a-z0-9-]+$/.test(name)) {
      return NextResponse.json({ error: 'invalid', tlds: {} });
    }
    const results = await Promise.all(
      STANDARD_TLDS.map(async (tld) => {
        const domain = `${name}${tld}`;
        const status = await checkOne(domain);
        return [tld, status] as const;
      }),
    );
    return NextResponse.json({ tlds: Object.fromEntries(results) });
  }

  // ── Mode 2: check a full custom domain (.com / .ng etc.) ─────────────────
  const domain = params.get('domain')?.trim().toLowerCase()
    .replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  if (!domain) return NextResponse.json({ error: 'Missing name or domain' }, { status: 400 });

  if (!/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
    return NextResponse.json({ available: false, reason: 'invalid' });
  }

  const status = await checkOne(domain);
  return NextResponse.json({ available: status === 'available', reason: status });
}
