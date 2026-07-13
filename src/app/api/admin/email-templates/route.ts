import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '../../../../../config/firebase-admin';
import { INITIAL_EMAIL_TEMPLATES } from '../../../../lib/initialEmailTemplates';

async function verifyAdmin(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token) return null;
  const decoded = await getAdminAuth().verifyIdToken(token);
  const db = getAdminDb();
  // Admins collection doc existence = is admin; fall back to role field in other collections
  const adminColDoc = await db.collection('admins').doc(decoded.uid).get();
  if (adminColDoc.exists) return decoded;
  for (const col of ['users', 'vendors']) {
    const d = await db.collection(col).doc(decoded.uid).get();
    if (d.exists && d.data()?.role === 'admin') return decoded;
  }
  return null;
}

// POST — seed initial templates if none exist
export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db   = getAdminDb();
    const snap = await db.collection('emailTemplates').limit(1).get();
    if (!snap.empty) {
      return NextResponse.json({ message: 'Templates already seeded', count: 0 });
    }

    const batch = db.batch();
    INITIAL_EMAIL_TEMPLATES.forEach((t: typeof INITIAL_EMAIL_TEMPLATES[number]) => {
      const ref = db.collection('emailTemplates').doc();
      batch.set(ref, { ...t, createdAt: new Date(), updatedAt: new Date() });
    });
    await batch.commit();

    return NextResponse.json({ message: 'Seeded', count: INITIAL_EMAIL_TEMPLATES.length });
  } catch (err) {
    console.error('[email-templates seed]', err);
    return NextResponse.json({ error: 'Failed to seed templates' }, { status: 500 });
  }
}
