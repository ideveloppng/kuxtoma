import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function GET() {
  try {
    const db = getAdminDb();
    const snap = await db.collection('contactMessages').orderBy('createdAt', 'desc').get();
    const messages = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        createdAt: data.createdAt?.toMillis?.() ?? null,
      };
    });
    return NextResponse.json({ messages });
  } catch (err) {
    console.error('[admin/messages GET]', err);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const db = getAdminDb();
    await db.collection('contactMessages').doc(id).update({ status: 'read' });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[admin/messages PATCH]', err);
    return NextResponse.json({ error: 'Failed to update message' }, { status: 500 });
  }
}
