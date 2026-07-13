import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getAdminAuth, getAdminDb } from '../../../../../config/firebase-admin';

const FROM     = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <onboarding@resend.dev>';
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';
const resend   = new Resend(process.env.RESEND_API_KEY);

function buildHtml(storeName: string, subject: string, message: string): string {
  const body = message.replace(/\n/g, '<br>');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#EFEFEF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#EFEFEF;">
<tr><td align="center" style="padding:32px 16px;">
<table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#fff;border:1px solid #DEDEDE;">
  <tr><td style="height:4px;background:linear-gradient(90deg,#6B6CF4 0%,#9B9CF9 100%);font-size:0;">&nbsp;</td></tr>
  <tr><td style="background:#0A0A0A;padding:20px 32px;"><span style="font-size:18px;font-weight:800;color:#fff;letter-spacing:-0.5px;">Kuxtoma</span></td></tr>
  <tr>
    <td style="padding:32px;">
      <p style="margin:0 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#737373;">Hello, ${storeName}</p>
      <h1 style="margin:0 0 24px;font-size:22px;font-weight:800;color:#0A0A0A;letter-spacing:-0.5px;">${subject}</h1>
      <div style="font-size:15px;line-height:1.75;color:#3A3A3A;">${body}</div>
    </td>
  </tr>
  <tr>
    <td style="padding:20px 32px;border-top:1px solid #E5E5E5;text-align:center;">
      <p style="margin:0;font-size:11px;color:#9999AA;">
        <a href="${BASE_URL}/vendor" style="color:#9999AA;">Vendor Dashboard</a> &middot;
        <a href="${BASE_URL}/contact" style="color:#9999AA;">Contact Support</a>
      </p>
      <p style="margin:8px 0 0;font-size:11px;color:#BBBBCC;">© ${new Date().getFullYear()} Kuxtoma. All rights reserved.</p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  try {
    // Verify caller is an authenticated admin
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const adminAuth = getAdminAuth();
    const decoded   = await adminAuth.verifyIdToken(token);

    const db        = getAdminDb();
    const adminDoc  = await db.collection('users').doc(decoded.uid).get();
    if (adminDoc.data()?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { subject, message, recipients } = await req.json() as {
      subject:    string;
      message:    string;
      recipients: { email: string; storeName: string }[];
    };

    if (!subject?.trim() || !message?.trim()) {
      return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
    }
    if (!Array.isArray(recipients) || recipients.length === 0) {
      return NextResponse.json({ error: 'No recipients provided' }, { status: 400 });
    }

    // Send in batches of 100 (Resend limit)
    const BATCH = 100;
    let sent = 0;

    for (let i = 0; i < recipients.length; i += BATCH) {
      const chunk = recipients.slice(i, i + BATCH);
      await resend.batch.send(
        chunk.map(({ email, storeName }) => ({
          from:    FROM,
          to:      email,
          subject,
          html:    buildHtml(storeName, subject, message),
        }))
      );
      sent += chunk.length;
    }

    return NextResponse.json({ sent });
  } catch (err) {
    console.error('[broadcast]', err);
    return NextResponse.json({ error: 'Failed to send broadcast' }, { status: 500 });
  }
}
