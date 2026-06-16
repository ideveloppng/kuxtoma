import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminDb } from '../../../../../config/firebase-admin';

const REFERRAL_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(): string {
  return Array.from({ length: 8 }, () =>
    REFERRAL_CHARS[Math.floor(Math.random() * REFERRAL_CHARS.length)]
  ).join('');
}

async function generateUniqueCode(db: FirebaseFirestore.Firestore): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = randomCode();
    const [infSnap, vendSnap] = await Promise.all([
      db.collection('influencers').where('referralCode', '==', code).limit(1).get(),
      db.collection('vendors').where('referralCode', '==', code).limit(1).get(),
    ]);
    if (infSnap.empty && vendSnap.empty) return code;
  }
  throw new Error('Could not generate a unique referral code');
}

export async function POST(req: NextRequest) {
  try {
    const { idToken, name, email } = await req.json();
    if (!idToken || !name || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    let uid: string;
    try {
      const decoded = await getAdminAuth().verifyIdToken(idToken);
      uid = decoded.uid;
    } catch {
      return NextResponse.json({ error: 'Invalid auth token' }, { status: 401 });
    }

    const db = getAdminDb();

    // Idempotent: if the doc already exists, return its existing referral code
    const existing = await db.collection('influencers').doc(uid).get();
    if (existing.exists) {
      return NextResponse.json({ referralCode: existing.data()!.referralCode });
    }

    const referralCode = await generateUniqueCode(db);

    await db.collection('influencers').doc(uid).set({
      uid,
      email,
      name,
      displayName: name,
      referralCode,
      status: 'active',
      role: 'influencer',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ referralCode });
  } catch (err) {
    console.error('[influencer/register]', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
