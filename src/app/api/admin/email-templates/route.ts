import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { verifyAdmin } from '../../../../lib/api-auth';
import { INITIAL_EMAIL_TEMPLATES } from '../../../../lib/initialEmailTemplates';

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
