import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../config/firebase-admin';

export async function POST(req: NextRequest) {
  try {
    const { uid, code } = await req.json();
    if (!uid || !code) {
      return NextResponse.json({ error: 'Missing uid or code' }, { status: 400 });
    }

    const db = getAdminDb();
    const verifyDoc = await db.collection('emailVerifications').doc(uid).get();

    if (!verifyDoc.exists) {
      return NextResponse.json({ error: 'invalid_code' }, { status: 400 });
    }

    const data = verifyDoc.data()!;

    if (data.code !== String(code)) {
      return NextResponse.json({ error: 'invalid_code' }, { status: 400 });
    }

    if (new Date() > data.expiresAt.toDate()) {
      await verifyDoc.ref.delete();
      return NextResponse.json({ error: 'expired_code' }, { status: 400 });
    }

    const { role } = data;
    const collectionName =
      role === 'vendor' ? 'vendors' : role === 'influencer' ? 'influencers' : 'users';

    try {
      await db.collection(collectionName).doc(uid).update({ emailVerified: true });
    } catch {
      // Document may not yet exist (e.g. vendor pending approval) — non-fatal
    }

    await verifyDoc.ref.delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[verify-email]', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
