import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '../../../../../config/firebase-admin';
import { subscriptionsOnServer } from '@/lib/subscriptionsServer';
import { FieldValue } from 'firebase-admin/firestore';

const PLAN_AMOUNTS: Record<string, number> = { growth: 8999, premium: 15999 };

export async function POST(req: NextRequest) {
  // 1. Verify Firebase ID token
  const authHeader = req.headers.get('Authorization');
  const idToken = authHeader?.replace('Bearer ', '').trim();
  if (!idToken) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let uid: string;
  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
  }

  let vendorId: string, storeId: string, planId: string;
  try {
    ({ vendorId, storeId, planId } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (uid !== vendorId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const planAmount = PLAN_AMOUNTS[planId];
  if (!planAmount) return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });

  if (!(await subscriptionsOnServer())) {
    return NextResponse.json({ error: 'Everything is free right now, so there is no plan to buy' }, { status: 409 });
  }

  const db = getAdminDb();
  const vendorRef = db.doc(`vendors/${vendorId}`);
  const storeRef  = db.doc(`stores/${storeId}`);

  try {
    await db.runTransaction(async (tx) => {
      const vendorSnap = await tx.get(vendorRef);
      const storeSnap  = await tx.get(storeRef);
      if (!vendorSnap.exists || !storeSnap.exists) throw new Error('Not found');

      const balance = (vendorSnap.data()?.referralBalance ?? 0) as number;
      if (balance < planAmount) throw new Error('Insufficient commission balance');

      tx.update(vendorRef, { referralBalance: FieldValue.increment(-planAmount) });
      tx.update(storeRef,  { plan: planId, planStatus: 'active', updatedAt: FieldValue.serverTimestamp() });
    });

    // Record as subscription request for audit trail
    await db.collection('subscriptionRequests').add({
      storeId,
      vendorId,
      storeName:      (await storeRef.get()).data()?.name ?? '',
      vendorEmail:    (await vendorRef.get()).data()?.email ?? '',
      currentPlan:    (await storeRef.get()).data()?.plan ?? 'starter',
      requestedPlan:  planId,
      amount:         `₦${planAmount.toLocaleString('en-NG')} (commission credit)`,
      paymentMethod:  'referral_credit',
      status:         'approved',
      createdAt:      FieldValue.serverTimestamp(),
      updatedAt:      FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
