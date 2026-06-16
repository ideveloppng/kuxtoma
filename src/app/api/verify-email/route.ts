import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../config/firebase-admin';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.kuxtoma.com';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');

  if (!token) {
    return NextResponse.redirect(`${BASE_URL}/vendor/register?error=invalid_token`);
  }

  try {
    const db = getAdminDb();
    const tokenDoc = await db.collection('emailVerifications').doc(token).get();

    if (!tokenDoc.exists) {
      return NextResponse.redirect(`${BASE_URL}/vendor/register?error=invalid_token`);
    }

    const { uid, expiresAt } = tokenDoc.data()!;

    if (new Date() > expiresAt.toDate()) {
      await tokenDoc.ref.delete();
      return NextResponse.redirect(`${BASE_URL}/vendor/register?error=expired_token`);
    }

    await db.collection('vendors').doc(uid).update({ emailVerified: true });
    await tokenDoc.ref.delete();

    return NextResponse.redirect(`${BASE_URL}/vendor?verified=1`);
  } catch (err) {
    console.error('[verify-email]', err);
    return NextResponse.redirect(`${BASE_URL}/vendor/register?error=invalid_token`);
  }
}
