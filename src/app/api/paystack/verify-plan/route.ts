import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { verifyFirebaseToken } from '@/lib/api-auth';
import { FieldValue } from 'firebase-admin/firestore';

type PaystackPayment = {
  status: string; amount: number; currency?: string; metadata?: unknown;
  subaccount?: { subaccount_code?: string } | null;
};

/** What the payment was started for. Paystack can hand this back as an object or as text. */
function paidFor(metadata: unknown): { storeId?: string; planId?: string } {
  try {
    const m = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
    return m && typeof m === 'object' ? m : {};
  } catch { return {}; }
}

const PLAN_AMOUNTS: Record<string, number> = {
  growth: 8999,
  premium: 15999,
};

export async function POST(req: NextRequest) {
  // Caller must be authenticated — prevents payment spoofing with arbitrary vendorIds
  const callerUid = await verifyFirebaseToken(req);
  if (!callerUid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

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

  // Only the characters Paystack allows in a reference
  if (typeof reference !== 'string' || !/^[A-Za-z0-9._=-]{1,200}$/.test(reference)) {
    return NextResponse.json({ error: 'Invalid payment reference' }, { status: 400 });
  }

  // The authenticated user must be the vendor they claim to be
  if (callerUid !== vendorId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const baseAmount = PLAN_AMOUNTS[planId];
  if (baseAmount === undefined) {
    return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
  }

  // Verify with Paystack
  let paystackData: { status: boolean; data?: PaystackPayment };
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

  const payment  = paystackData.data!;
  const paidKobo = payment.amount;
  const meant    = paidFor(payment.metadata);

  // The payment must be for this shop and this plan, in naira, and paid to Kuxtoma rather than to a vendor
  if (meant.storeId !== storeId || meant.planId !== planId || payment.subaccount?.subaccount_code
    || (payment.currency && payment.currency !== 'NGN')) {
    console.error(`[paystack/verify-plan] Payment ${reference} was not made for this plan`);
    return NextResponse.json({ error: 'This payment was not made for this plan.' }, { status: 409 });
  }

  try {
    const db = getAdminDb();

    // One payment switches on one plan, once
    const usedAlready = (used: FirebaseFirestore.DocumentData | undefined) =>
      used?.storeId === storeId && used?.requestedPlan === planId
        ? NextResponse.json({ ok: true })
        : NextResponse.json({ error: 'This payment has already been used.' }, { status: 409 });
    const requestRef = db.collection('subscriptionRequests').doc(`paystack_${reference}`);
    const earlier = await db.collection('subscriptionRequests').where('paymentReference', '==', reference).limit(1).get();
    if (!earlier.empty) return usedAlready(earlier.docs[0].data());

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
    if (store.vendorId !== callerUid) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const amountLabel = `₦${Math.round(discountedAmount).toLocaleString('en-NG')}`;

    // Saved together: `create` fails if this payment was used a moment ago, and then nothing changes
    const batch = db.batch();
    batch.create(requestRef, {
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

    batch.update(storeRef, {
      plan:       planId,
      planStatus: 'active',
      updatedAt:  FieldValue.serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      const used = await requestRef.get();
      if (used.exists) return usedAlready(used.data());
      throw err;
    }

    // Increment promo usage after everything else succeeds
    if (promoSnap) {
      await promoSnap.ref.update({ usedCount: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() });
    }

    // Credit vendor-to-vendor referral commission and influencer commission, best-effort
    try {
      const REFERRAL_PLANS: Record<string, number> = { growth: 8999, premium: 15999 };
      if (REFERRAL_PLANS[planId]) {
        const vendorSnap = await db.collection('vendors').doc(vendorId).get();
        const vendorData = vendorSnap.exists ? vendorSnap.data() : null;

        // Vendor-to-vendor referral (fixed 15% on net paid)
        const referredById = vendorData?.referredById as string | undefined;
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

        // Influencer commission (rate from platformConfig/influencerSettings)
        const influencerReferredById = vendorData?.influencerReferredById as string | undefined;
        if (influencerReferredById) {
          const [influencerSnap, settingsSnap] = await Promise.all([
            db.collection('influencers').doc(influencerReferredById).get(),
            db.doc('platformConfig/influencerSettings').get(),
          ]);
          if (influencerSnap.exists && influencerSnap.data()!.status === 'active') {
            const settings = settingsSnap.exists
              ? settingsSnap.data()!
              : { commissionRate: 0.30, holdPeriodDays: 14 };
            const netAmountPaid  = discountedAmount;
            const discountAmt    = baseAmount - discountedAmount;
            const commissionAmount = Math.round(netAmountPaid * settings.commissionRate * 100) / 100;
            const holdUntil = new Date();
            holdUntil.setDate(holdUntil.getDate() + (settings.holdPeriodDays ?? 14));
            await db.collection('influencerCommissions').add({
              influencerId:     influencerReferredById,
              influencerEmail:  influencerSnap.data()!.email,
              vendorId,
              vendorEmail:      store.vendorEmail,
              storeName:        store.name,
              paystackReference: reference,
              planId,
              planListPrice:    baseAmount,
              discountAmount:   Math.round(discountAmt * 100) / 100,
              netAmountPaid:    Math.round(netAmountPaid * 100) / 100,
              commissionRate:   settings.commissionRate,
              commissionAmount,
              status:           'pending',
              holdUntil,
              createdAt:        FieldValue.serverTimestamp(),
              updatedAt:        FieldValue.serverTimestamp(),
            });
          }
        }
      }
    } catch (refErr) {
      console.error('[verify-plan] Commission credit failed (non-fatal):', refErr);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[paystack/verify-plan] Firebase error:', err);
    return NextResponse.json({
      error: `Plan activation failed. Your payment was received. Contact support with reference: ${reference}`,
    }, { status: 500 });
  }
}
