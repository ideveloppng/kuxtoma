import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const PLAN_AMOUNTS: Record<string, number> = {
  growth: 8999,
  premium: 15999,
};

export async function POST(req: NextRequest) {
  if (!process.env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: 'Payment not configured' }, { status: 503 });
  }

  let reference: string, storeId: string, vendorId: string, planId: string;
  try {
    ({ reference, storeId, vendorId, planId } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!reference || !storeId || !vendorId || !planId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const expectedAmount = PLAN_AMOUNTS[planId];
  if (expectedAmount === undefined) {
    return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
  }

  // Verify with Paystack
  let paystackData: { status: boolean; data?: { status: string; amount: number } };
  try {
    const paystackRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );
    paystackData = await paystackRes.json();
  } catch (err) {
    console.error('[paystack/verify-plan] Paystack API call failed:', err);
    return NextResponse.json({ error: 'Could not reach payment provider. Please contact support.' }, { status: 502 });
  }

  if (!paystackData.status || paystackData.data?.status !== 'success') {
    return NextResponse.json({ error: 'Payment not confirmed by Paystack.' }, { status: 402 });
  }

  const paidKobo     = paystackData.data!.amount;
  const expectedKobo = expectedAmount * 100;

  if (paidKobo < expectedKobo) {
    console.error(`[paystack/verify-plan] Underpayment: expected ${expectedKobo}, got ${paidKobo}`);
    return NextResponse.json({ error: 'Payment amount does not match plan price.' }, { status: 402 });
  }

  try {
    const db = getAdminDb();
    const storeRef = db.doc(`stores/${storeId}`);
    const storeSnap = await storeRef.get();

    if (!storeSnap.exists) {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }

    const store = storeSnap.data()!;
    const amountLabel = `₦${expectedAmount.toLocaleString('en-NG')}`;

    // Create an auto-approved subscription request so it appears on admin dashboard
    await db.collection('subscriptionRequests').add({
      storeId,
      storeName:      store.name,
      vendorEmail:    store.vendorEmail,
      vendorId,
      currentPlan:    store.plan ?? 'starter',
      requestedPlan:  planId,
      amount:         amountLabel,
      paymentMethod:  'paystack',
      paymentReference: reference,
      status:         'approved',
      createdAt:      FieldValue.serverTimestamp(),
      updatedAt:      FieldValue.serverTimestamp(),
    });

    // Activate the plan immediately
    await storeRef.update({
      plan:       planId,
      planStatus: 'active',
      updatedAt:  FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[paystack/verify-plan] Firebase error:', err);
    return NextResponse.json({
      error: `Plan activation failed. Your payment was received — contact support with reference: ${reference}`,
    }, { status: 500 });
  }
}
