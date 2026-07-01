import { NextRequest, NextResponse } from 'next/server';
import { saveContactMessage } from '../../../lib/firestore';

export async function POST(req: NextRequest) {
  try {
    const { name, email, subject, message } = await req.json();
    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    const id = await saveContactMessage({ name, email, subject: subject || undefined, message, status: 'unread' });
    return NextResponse.json({ success: true, id });
  } catch (err) {
    console.error('[contact]', err);
    return NextResponse.json({ error: 'Failed to save message' }, { status: 500 });
  }
}
