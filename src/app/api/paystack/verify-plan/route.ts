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

  let reference: string, storeId: string, vendorId: string, planId: string, promoCode: string | undefined;
  try {
    ({ reference, storeId, vendorId, planId, promoCode } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!reference || !storeId || !vendorId || !planId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const baseAmount = PLAN_AMOUNTS[planId];
  if (baseAmount === undefined) {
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

  const paidKobo = paystackData.data!.amount;

  try {
    const db = getAdminDb();

    // ── Resolve promo discount server-side ────────────────────────────────────
    let discountedAmount = baseAmount;
    let promoSnap: FirebaseFirestore.QueryDocumentSnapshot | null = null;

    if (promoCode) {
      const code = promoCode.toUpperCase().trim();
      const promoQuery = await db.collection('planPromos')
        .where('code', '==', code)
        .where('isActive', '==', true)
        .limit(1)
        .get();

      if (!promoQuery.empty) {
        const promoDoc = promoQuery.docs[0];
        const promo = promoDoc.data();
        const now = new Date();
        const expired = promo.expiresAt && promo.expiresAt.toDate() < now;
        const exhausted = promo.maxUses !== undefined && promo.usedCount >= promo.maxUses;
        const wrongPlan = promo.applicablePlans?.length > 0 && !promo.applicablePlans.includes(planId);

        if (!expired && !exhausted && !wrongPlan) {
          promoSnap = promoDoc;
          if (promo.type === 'percentage') {
            discountedAmount = Math.max(0, baseAmount * (1 - promo.value / 100));
          } else {
            discountedAmount = Math.max(0, baseAmount - promo.value);
          }
        }
      }
    }

    // Allow up to 1% tolerance for floating-point kobo rounding
    const expectedKobo = Math.round(discountedAmount * 100);
    const tolerance    = Math.ceil(expectedKobo * 0.01);
    if (paidKobo < expectedKobo - tolerance) {
      console.error(`[paystack/verify-plan] Underpayment: expected ${expectedKobo}, got ${paidKobo}`);
      return NextResponse.json({ error: 'Payment amount does not match plan price.' }, { status: 402 });
    }

    const storeRef  = db.doc(`stores/${storeId}`);
    const storeSnap = await storeRef.get();
    if (!storeSnap.exists) {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }

    const store       = storeSnap.data()!;
    const amountLabel = `₦${Math.round(discountedAmount).toLocaleString('en-NG')}`;

    await db.collection('subscriptionRequests').add({
      storeId,
      storeName:        store.name,
      vendorEmail:      store.vendorEmail,
      vendorId,
      currentPlan:      store.plan ?? 'starter',
      requestedPlan:    planId,
      amount:           amountLabel,
      paymentMethod:    'paystack',
      paymentReference: reference,
      promoCode:        promoSnap ? promoSnap.data().code : null,
      status:           'approved',
      createdAt:        FieldValue.serverTimestamp(),
      updatedAt:        FieldValue.serverTimestamp(),
    });

    await storeRef.update({
      plan:       planId,
      planStatus: 'active',
      updatedAt:  FieldValue.serverTimestamp(),
    });

    // Increment promo usage after everything else succeeds
    if (promoSnap) {
      await promoSnap.ref.update({ usedCount: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() });
    }

    // Credit referral commission (15%) to whoever referred this vendor, best-effort
    try {
      const REFERRAL_PLANS: Record<string, number> = { growth: 8999, premium: 15999 };
      if (REFERRAL_PLANS[planId]) {
        const vendorSnap = await db.collection('vendors').doc(vendorId).get();
        const referredById = vendorSnap.exists ? (vendorSnap.data()?.referredById as string | undefined) : undefined;
        if (referredById) {
          const commission = Math.round(discountedAmount * 0.15);
          await db.collection('vendors').doc(referredById).update({
            referralBalance: FieldValue.increment(commission),
          });
          await db.collection('referrals').add({
            referrerId:        referredById,
            referredVendorId:  vendorId,
            referredStoreName: store.name,
            planId,
            planAmount:  Math.round(discountedAmount),
            commission,
            createdAt: FieldValue.serverTimestamp(),
          });
        }
      }
    } catch (refErr) {
      console.error('[verify-plan] Referral credit failed (non-fatal):', refErr);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[paystack/verify-plan] Firebase error:', err);
    return NextResponse.json({
      error: `Plan activation failed. Your payment was received — contact support with reference: ${reference}`,
    }, { status: 500 });
  }
}
