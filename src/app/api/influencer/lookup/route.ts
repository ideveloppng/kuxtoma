import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';

// Returns the influencer ID for a given referral code, or null if not found / inactive.
// Also enforces the self-referral guard: if the registering vendor's email matches
// the influencer's email, the attribution is rejected.
export async function GET(req: NextRequest) {
  const code        = req.nextUrl.searchParams.get('code')?.trim().toUpperCase();
  const vendorEmail = req.nextUrl.searchParams.get('vendorEmail')?.trim().toLowerCase();

  if (!code) return NextResponse.json({ influencerId: null });

  try {
    const db   = getAdminDb();
    const snap = await db
      .collection('influencers')
      .where('referralCode', '==', code)
      .where('status', '==', 'active')
      .limit(1)
      .get();

    if (snap.empty) return NextResponse.json({ influencerId: null });

    const influencer = snap.docs[0].data();

    // Block self-referral
    if (vendorEmail && influencer.email?.toLowerCase() === vendorEmail) {
      return NextResponse.json({ influencerId: null });
    }

    return NextResponse.json({ influencerId: snap.docs[0].id });
  } catch {
    return NextResponse.json({ influencerId: null });
  }
}
