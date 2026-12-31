import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { verifyFirebaseToken } from '@/lib/api-auth';
import { planAllows } from '@/lib/planAccess';
import { subscriptionsOnServer } from '@/lib/subscriptionsServer';
import { FieldValue } from 'firebase-admin/firestore';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export async function POST(req: NextRequest) {
  const callerUid = await verifyFirebaseToken(req);
  if (!callerUid) return NextResponse.json({ error: 'Please sign in again' }, { status: 401 });

  let storeId: string, vendorId: string, domain: string, requestType: 'standard' | 'special';
  try {
    ({ storeId, vendorId, domain, requestType } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  if (!requestType) requestType = 'standard';

  if (!storeId || !vendorId || !domain) {
    return NextResponse.json({ error: 'Missing storeId, vendorId, or domain' }, { status: 400 });
  }

  const cleanDomain = domain.trim().toLowerCase()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');

  if (!/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/.test(cleanDomain)) {
    return NextResponse.json({ error: 'Invalid domain format' }, { status: 400 });
  }

  const db = getAdminDb();
  const storeRef = db.collection('stores').doc(storeId);
  const snap = await storeRef.get();

  if (!snap.exists) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

  const store = snap.data()!;
  // The signed-in person must own the store. The ids in the request are public, so they prove nothing.
  if (store.vendorId !== callerUid || vendorId !== callerUid) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!planAllows(store.plan, 'customDomain', await subscriptionsOnServer())) return NextResponse.json({ error: 'Custom domains require the Premium plan' }, { status: 403 });

  // Check domain isn't taken by another store
  const existing = await db.collection('stores').where('customDomain', '==', cleanDomain).limit(1).get();
  if (!existing.empty && existing.docs[0].id !== storeId) {
    return NextResponse.json({ error: 'This domain is already in use by another store' }, { status: 409 });
  }

  await storeRef.update({
    customDomain:            cleanDomain,
    customDomainStatus:      'pending',
    customDomainRequestType: requestType,
    updatedAt:               FieldValue.serverTimestamp(),
  });

  // Notify admin via email (fire-and-forget)
  fetch(`${BASE_URL}/api/email`, {
    method:  'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Secret': process.env.INTERNAL_API_SECRET ?? '',
    },
    body: JSON.stringify({
      type: 'admin_custom_domain_request',
      data: {
        storeName:   store.name,
        vendorEmail: store.vendorEmail,
        domain:      cleanDomain,
        requestType,
      },
    }),
  }).catch(() => {});

  return NextResponse.json({ success: true, domain: cleanDomain, status: 'pending' });
}
