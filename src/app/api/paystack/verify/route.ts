import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: NextRequest) {
  if (!process.env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: 'Payment not configured' }, { status: 503 });
  }

  let reference: string, orderId: string, storeId: string;
  try {
    ({ reference, orderId, storeId } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!reference || !orderId || !storeId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  try {
    // 1. Verify with Paystack
    const paystackRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );
    const paystackData = await paystackRes.json();

    if (!paystackData.status || paystackData.data?.status !== 'success') {
      return NextResponse.json({ error: 'Payment not successful' }, { status: 402 });
    }

    // 2. Fetch order to verify amount (prevents underpayment fraud)
    const orderRef = getAdminDb().doc(`stores/${storeId}/orders/${orderId}`);
    const orderSnap = await orderRef.get();

    if (!orderSnap.exists) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const order = orderSnap.data()!;

    // Guard against double-processing
    if (order.status === 'paid') {
      return NextResponse.json({ ok: true, alreadyPaid: true });
    }

    const expectedKobo = Math.round(order.total * 100);
    const paidKobo     = paystackData.data.amount as number;

    if (paidKobo < expectedKobo) {
      console.error(`[paystack/verify] Underpayment on order ${orderId}: expected ${expectedKobo}, got ${paidKobo}`);
      return NextResponse.json({ error: 'Payment amount does not match order total' }, { status: 402 });
    }

    // 3. Mark order as paid
    await orderRef.update({
      status:           'paid',
      paymentReference: reference,
      paymentGateway:   'paystack',
      updatedAt:        FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[paystack/verify]', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
