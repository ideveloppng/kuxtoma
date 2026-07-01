import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: NextRequest) {
  try {
    const { name, email, subject, message } = await req.json();
    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    const db = getAdminDb();
    const ref = await db.collection('contactMessages').add({
      name,
      email,
      subject: subject || null,
      message,
      status: 'unread',
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ success: true, id: ref.id });
  } catch (err) {
    console.error('[contact POST]', err);
    return NextResponse.json({ error: 'Failed to save message' }, { status: 500 });
  }
}
