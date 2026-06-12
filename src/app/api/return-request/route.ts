import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: NextRequest) {
  let orderId: string, storeId: string, customerEmail: string, reason: string;
  try {
    ({ orderId, storeId, customerEmail, reason } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!orderId || !storeId || !customerEmail || !reason?.trim()) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  try {
    const db = getAdminDb();
    const orderRef = db.doc(`stores/${storeId}/orders/${orderId}`);
    const [orderSnap, storeSnap] = await Promise.all([
      orderRef.get(),
      db.doc(`stores/${storeId}`).get(),
    ]);

    if (!orderSnap.exists) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const order = orderSnap.data()!;

    if (order.customerEmail.toLowerCase() !== customerEmail.trim().toLowerCase()) {
      return NextResponse.json({ error: 'Email does not match this order' }, { status: 403 });
    }

    if (order.status !== 'delivered') {
      return NextResponse.json({ error: 'Returns can only be requested for delivered orders' }, { status: 400 });
    }

    if (order.returnRequestedAt) {
      return NextResponse.json({ error: 'A return request has already been submitted for this order' }, { status: 409 });
    }

    const store = storeSnap.exists ? storeSnap.data()! : {};

    await db.collection('returnRequests').add({
      storeId,
      orderId,
      storeName:     store.name ?? '',
      vendorEmail:   store.vendorEmail ?? '',
      customerName:  order.customerName,
      customerEmail: order.customerEmail,
      reason:        reason.trim(),
      status:        'open',
      createdAt:     FieldValue.serverTimestamp(),
      updatedAt:     FieldValue.serverTimestamp(),
    });

    await orderRef.update({
      returnRequestedAt: FieldValue.serverTimestamp(),
      updatedAt:         FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      ok: true,
      vendorEmail:   store.vendorEmail ?? '',
      storeName:     store.name ?? '',
      customerName:  order.customerName,
      customerEmail: order.customerEmail,
    });
  } catch (err) {
    console.error('[return-request]', err);
    return NextResponse.json({ error: 'Failed to submit return request. Please try again.' }, { status: 500 });
  }
}
