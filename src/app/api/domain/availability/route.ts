import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';

const STANDARD_TLDS = ['.store', '.shop'] as const;

type CheckResult = 'available' | 'taken' | 'in_use' | 'error';

// Uses Cloudflare DNS-over-HTTPS — no API key, works for all TLDs.
// NXDOMAIN (status 3) = domain not in DNS = available.
// Status 0 with NS answers = domain exists = taken.
async function checkDns(domain: string): Promise<'available' | 'taken' | 'error'> {
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=NS`,
      {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) return 'error';
    const data = await res.json() as { Status: number; Answer?: unknown[] };
    // Status 3 = NXDOMAIN — domain has no DNS records, almost certainly unregistered
    if (data.Status === 3) return 'available';
    // Status 0 = NOERROR — domain exists in DNS, either has NS records or SOA
    if (data.Status === 0) return 'taken';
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

  return checkDns(domain);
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
