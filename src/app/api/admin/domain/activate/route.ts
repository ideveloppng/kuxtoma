import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const VERCEL_TOKEN      = process.env.VERCEL_API_TOKEN!;
const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID!;
const BASE_URL          = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export async function POST(req: NextRequest) {
  let storeId: string;
  try {
    ({ storeId } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!storeId) return NextResponse.json({ error: 'Missing storeId' }, { status: 400 });

  const db = getAdminDb();
  const storeRef = db.collection('stores').doc(storeId);
  const snap = await storeRef.get();

  if (!snap.exists) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

  const store = snap.data()!;
  const domain: string | undefined = store.customDomain;

  if (!domain) return NextResponse.json({ error: 'No custom domain on this store' }, { status: 400 });

  // Register domain with Vercel
  const vercelRes = await fetch(
    `https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/domains`,
    {
      method:  'POST',
      headers: { Authorization: `Bearer ${VERCEL_TOKEN}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify({ name: domain }),
    },
  );

  const vercelData = await vercelRes.json() as Record<string, unknown>;

  if (!vercelRes.ok) {
    const msg = (vercelData.error as { message?: string } | undefined)?.message ?? 'Vercel registration failed';
    await storeRef.update({ customDomainStatus: 'failed', updatedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  // Immediately check if domain is already verified on Vercel (happens fast when
  // the domain was purchased and DNS-configured through Vercel itself)
  let finalStatus: 'configuring' | 'active' = 'configuring';
  try {
    const checkRes = await fetch(
      `https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}`,
      { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } },
    );
    if (checkRes.ok) {
      const checkData = await checkRes.json() as { verified?: boolean };
      if (checkData.verified === true) finalStatus = 'active';
    }
  } catch { /* fall through — status stays configuring */ }

  await storeRef.update({ customDomainStatus: finalStatus, updatedAt: FieldValue.serverTimestamp() });

  // If already active, notify vendor their domain is live
  if (finalStatus === 'active') {
    fetch(`${BASE_URL}/api/email`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'vendor_domain_active',
        data: { vendorEmail: store.vendorEmail, storeName: store.name, domain },
      }),
    }).catch(() => {});
  }

  return NextResponse.json({ success: true, status: finalStatus, domain });
}
