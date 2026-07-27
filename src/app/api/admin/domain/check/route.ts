import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../../config/firebase-admin';
import { verifyAdmin } from '@/lib/api-auth';
import { FieldValue } from 'firebase-admin/firestore';

const VERCEL_TOKEN      = process.env.VERCEL_API_TOKEN!;
const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID!;
const BASE_URL          = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export async function POST(req: NextRequest) {
  const adminUid = await verifyAdmin(req);
  if (!adminUid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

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

  const domain: string | undefined = snap.data()!.customDomain;
  if (!domain) return NextResponse.json({ error: 'No custom domain on this store' }, { status: 400 });

  const vercelRes = await fetch(
    `https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}`,
    { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } },
  );

  if (!vercelRes.ok) {
    return NextResponse.json({ error: 'Failed to fetch domain status from Vercel' }, { status: 502 });
  }

  const data = await vercelRes.json() as { verified?: boolean };
  const isActive = data.verified === true;

  if (isActive) {
    await storeRef.update({ customDomainStatus: 'active', updatedAt: FieldValue.serverTimestamp() });

    const store = snap.data()!;
    fetch(`${BASE_URL}/api/email`, {
      method:  'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': process.env.INTERNAL_API_SECRET ?? '',
      },
      body: JSON.stringify({
        type: 'vendor_domain_active',
        data: { vendorEmail: store.vendorEmail, storeName: store.name, domain },
      }),
    }).catch(() => {});
  }

  return NextResponse.json({ success: true, verified: isActive, status: isActive ? 'active' : 'configuring' });
}
