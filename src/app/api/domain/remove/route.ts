import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { verifyAdmin, verifyFirebaseToken } from '@/lib/api-auth';
import { FieldValue } from 'firebase-admin/firestore';

const VERCEL_TOKEN      = process.env.VERCEL_API_TOKEN!;
const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID!;

async function removeDomainFromVercel(domain: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(
    `https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}`,
    {
      method:  'DELETE',
      headers: { Authorization: `Bearer ${VERCEL_TOKEN}` },
    },
  );
  if (res.status === 404) return { ok: true };
  if (!res.ok) {
    let msg = 'Vercel error';
    try {
      const data = await res.json() as { error?: { message?: string } };
      msg = data.error?.message ?? msg;
    } catch { /* ignore */ }
    return { ok: false, error: msg };
  }
  return { ok: true };
}

export async function DELETE(req: NextRequest) {
  // Determine caller: admin (can remove any store) or vendor (own store only)
  const adminUid = await verifyAdmin(req);
  const callerUid = adminUid ?? await verifyFirebaseToken(req);

  if (!callerUid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let storeId: string, vendorId: string | undefined;
  try {
    ({ storeId, vendorId } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!storeId) return NextResponse.json({ error: 'Missing storeId' }, { status: 400 });
  if (!adminUid && !vendorId) return NextResponse.json({ error: 'Missing vendorId' }, { status: 400 });

  const db = getAdminDb();
  const storeRef = db.collection('stores').doc(storeId);
  const snap = await storeRef.get();

  if (!snap.exists) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

  const store = snap.data()!;

  // Non-admin callers must own the store and their token uid must match the vendorId
  if (!adminUid) {
    if (store.vendorId !== vendorId || vendorId !== callerUid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const domain: string | undefined = store.customDomain;
  if (!domain) return NextResponse.json({ success: true, message: 'No domain to remove' });

  const vercel = await removeDomainFromVercel(domain);
  if (!vercel.ok) {
    return NextResponse.json({ error: vercel.error }, { status: 502 });
  }

  await storeRef.update({
    customDomain:       FieldValue.delete(),
    customDomainStatus: FieldValue.delete(),
    updatedAt:          FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true, message: `${domain} removed from your store and Vercel.` });
}
