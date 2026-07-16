import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, getAdminAuth } from '../../../../../config/firebase-admin';

async function verifyAdmin(req: NextRequest): Promise<boolean> {
  const auth = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!auth) return false;
  try {
    const decoded = await getAdminAuth().verifyIdToken(auth);
    const db = getAdminDb();
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    return adminDoc.exists;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  if (!(await verifyAdmin(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const q = req.nextUrl.searchParams.get('q')?.toLowerCase() ?? '';
  const db = getAdminDb();
  const snap = await db.collection('vendors').limit(200).get();

  const vendors = snap.docs
    .map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: data.displayName ?? '',
        email: data.email ?? '',
      };
    })
    .filter((v) =>
      !q ||
      v.displayName.toLowerCase().includes(q) ||
      v.email.toLowerCase().includes(q)
    )
    .slice(0, 10);

  return NextResponse.json({ vendors });
}
