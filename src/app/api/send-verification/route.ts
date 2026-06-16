import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getAdminDb } from '../../../../config/firebase-admin';
import { randomUUID } from 'crypto';

const BASE_URL  = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.kuxtoma.com';
const FROM      = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <noreply@kuxtoma.com>';

function verificationEmailHtml(displayName: string, verifyUrl: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verify your email</title></head>
<body style="margin:0;padding:0;background:#F5F5F5;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:580px;margin:32px auto;background:#ffffff;border:1px solid #E5E5E5;">
  <div style="background:#0A0A0A;padding:20px 32px;">
    <span style="color:#ffffff;font-size:14px;font-weight:700;letter-spacing:3px;text-transform:uppercase;">KUXTOMA</span>
  </div>
  <div style="padding:32px 32px 24px;">
    <h1 style="font-size:22px;font-weight:700;color:#0A0A0A;margin:0 0 8px;letter-spacing:-0.5px;">Verify your email address</h1>
    <p style="font-size:14px;color:#0A0A0A;margin:0 0 12px;line-height:1.6;">Hi ${displayName}, thanks for registering on Kuxtoma. Please verify your email address to confirm your account.</p>
    <p style="font-size:14px;color:#737373;margin:0 0 24px;line-height:1.6;">This link expires in 24 hours.</p>
    <a href="${verifyUrl}" style="display:inline-block;background:#0A0A0A;color:#ffffff;text-decoration:none;padding:12px 28px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;margin:0 0 24px;">Verify Email Address</a>
    <div style="border-top:1px solid #E5E5E5;margin:24px 0;"></div>
    <p style="font-size:12px;color:#AAAAAA;margin:0;line-height:1.6;">If you did not create an account on Kuxtoma, you can safely ignore this email.</p>
  </div>
  <div style="background:#F5F5F5;padding:16px 32px;border-top:1px solid #E5E5E5;">
    <p style="color:#AAAAAA;font-size:11px;margin:0;line-height:1.6;">
      &copy; 2026 Kuxtoma &mdash; Multi-vendor e-commerce platform.<br>
      This is an automated message, please do not reply.
    </p>
  </div>
</div>
</body></html>`;
}

export async function POST(req: NextRequest) {
  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: 'Email not configured' }, { status: 503 });
  }

  try {
    const { uid, email, displayName } = await req.json();
    if (!uid || !email) {
      return NextResponse.json({ error: 'Missing uid or email' }, { status: 400 });
    }

    const token = randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const db = getAdminDb();
    await db.collection('emailVerifications').doc(token).set({ uid, email, expiresAt });

    const verifyUrl = `${BASE_URL}/api/verify-email?token=${token}`;
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: FROM,
      to: email,
      subject: 'Verify your email address — Kuxtoma',
      html: verificationEmailHtml(displayName ?? 'there', verifyUrl),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[send-verification]', err);
    return NextResponse.json({ error: 'Failed to send verification email' }, { status: 500 });
  }
}
