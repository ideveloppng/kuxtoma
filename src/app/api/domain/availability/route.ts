import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';

const VERCEL_TOKEN = process.env.VERCEL_API_TOKEN!;

const STANDARD_TLDS = ['.store', '.shop'] as const;

type CheckResult = 'available' | 'taken' | 'in_use' | 'error';

async function checkOne(domain: string): Promise<CheckResult> {
  // Check our Firestore first
  try {
    const db = getAdminDb();
    const existing = await db.collection('stores').where('customDomain', '==', domain).limit(1).get();
    if (!existing.empty) return 'in_use';
  } catch {
    return 'error';
  }

  if (!VERCEL_TOKEN) return 'error';

  // Check Vercel
  try {
    const res = await fetch(
      `https://api.vercel.com/v4/domains/status?name=${encodeURIComponent(domain)}`,
      { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } },
    );
    if (!res.ok) return 'error';
    const data = await res.json() as { available?: boolean };
    return data.available === true ? 'available' : 'taken';
  } catch {
    return 'error';
  }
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
