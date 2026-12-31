import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { FieldValue } from 'firebase-admin/firestore';
import { verifyAdmin } from '@/lib/api-auth';
import { alertSettings, getAlertEmail, isEmail } from '@/lib/alertEmail';

export const dynamic = 'force-dynamic';

const FROM = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <onboarding@resend.dev>';
const refuse = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

export async function GET(req: NextRequest) {
  if (!(await verifyAdmin(req))) return refuse();
  return NextResponse.json({ email: await getAlertEmail() });
}

export async function PUT(req: NextRequest) {
  const uid = await verifyAdmin(req);
  if (!uid) return refuse();
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (!isEmail(email)) return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
  await alertSettings().set({ email, updatedBy: uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return NextResponse.json({ email });
}

/** Send a test to the saved address, never to one given in the request. */
export async function POST(req: NextRequest) {
  if (!(await verifyAdmin(req))) return refuse();
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: 'Email is not set up on the server' }, { status: 503 });
  const email = await getAlertEmail();
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM, to: email,
    subject: 'Kuxtoma test alert',
    html: '<p>This is a test from your Kuxtoma admin settings.</p><p>Your alerts will arrive at this address.</p>',
  });
  if (error) {
    console.error('[alert-email] Test failed', error);
    return NextResponse.json({ error: 'The test email could not be sent' }, { status: 502 });
  }
  return NextResponse.json({ email });
}
