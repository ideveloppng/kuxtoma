import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const REASONS = [
  'Paid but never received order',
  'Product is fake or counterfeit',
  'Product does not match description',
  'Suspected scam or fraud',
  'Store is unresponsive',
  'Other',
] as const;

export async function POST(req: NextRequest) {
  try {
    const { storeSlug, storeName, reason, details, reporterEmail } = await req.json();

    if (!storeSlug || !reason) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!REASONS.includes(reason)) {
      return NextResponse.json({ error: 'Invalid reason' }, { status: 400 });
    }

    const db = getAdminDb();
    await db.collection('storeReports').add({
      storeSlug,
      storeName: storeName ?? null,
      reason,
      details: details?.trim() ?? null,
      reporterEmail: reporterEmail?.trim() ?? null,
      status: 'open',
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[report-store POST]', err);
    return NextResponse.json({ error: 'Failed to submit report' }, { status: 500 });
  }
}
