import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')?.trim().toUpperCase();
  if (!code) return NextResponse.json({ vendorId: null });

  try {
    const db = getAdminDb();
    const snap = await db.collection('vendors').where('referralCode', '==', code).limit(1).get();
    if (snap.empty) return NextResponse.json({ vendorId: null });
    return NextResponse.json({ vendorId: snap.docs[0].id });
  } catch {
    return NextResponse.json({ vendorId: null });
  }
}
