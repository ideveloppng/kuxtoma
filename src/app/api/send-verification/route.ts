import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getAdminDb } from '../../../../config/firebase-admin';
import { rateLimit } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/api-auth';

const FROM = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <noreply@kuxtoma.com>';
const ALLOWED_ROLES = new Set(['vendor', 'influencer', 'customer']);

function verificationEmailHtml(displayName: string, code: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Your verification code</title></head>
<body style="margin:0;padding:0;background:#F5F5F5;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:580px;margin:32px auto;background:#ffffff;border:1px solid #E5E5E5;">
  <div style="background:#0A0A0A;padding:20px 32px;">
    <span style="color:#ffffff;font-size:14px;font-weight:700;letter-spacing:3px;text-transform:uppercase;">KUXTOMA</span>
  </div>
  <div style="padding:40px 32px 32px;">
    <h1 style="font-size:22px;font-weight:700;color:#0A0A0A;margin:0 0 8px;letter-spacing:-0.5px;">Verify your email address</h1>
    <p style="font-size:14px;color:#0A0A0A;margin:0 0 32px;line-height:1.6;">Hi ${displayName}, enter the code below to verify your email address. The code expires in <strong>10 minutes</strong>.</p>
    <div style="text-align:center;margin:0 0 32px;">
      <div style="display:inline-block;background:#F5F5F5;border:1px solid #E5E5E5;padding:20px 40px;">
        <span style="font-size:40px;font-weight:700;color:#0A0A0A;letter-spacing:12px;font-family:monospace;">${code}</span>
      </div>
    </div>
    <div style="border-top:1px solid #E5E5E5;margin:0 0 20px;"></div>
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

  // Rate limit: 5 requests per IP per 10 minutes
  const ip = getClientIp(req);
  if (!rateLimit(`send-verification:ip:${ip}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait before trying again.' }, { status: 429 });
  }

  try {
    const { uid, email, displayName, role } = await req.json();

    if (!uid || typeof uid !== 'string' || !email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Missing or invalid uid or email' }, { status: 400 });
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    // Allowlist roles — prevent privilege escalation
    const safeRole = ALLOWED_ROLES.has(role) ? role : 'customer';

    // Rate limit per email: max 3 codes per email per hour
    if (!rateLimit(`send-verification:email:${email.toLowerCase()}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many verification attempts for this email. Please wait.' }, { status: 429 });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const db = getAdminDb();
    await db.collection('emailVerifications').doc(uid).set({
      uid,
      email,
      code,
      role: safeRole,
      expiresAt,
    });

    const resend = new Resend(process.env.RESEND_API_KEY);
    const emailTimeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Resend timeout')), 8000)
    );
    await Promise.race([
      resend.emails.send({
        from: FROM,
        to: email,
        subject: `${code} is your Kuxtoma verification code`,
        html: verificationEmailHtml(displayName ?? 'there', code),
      }),
      emailTimeout,
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[send-verification]', err);
    return NextResponse.json({ error: 'Failed to send verification email' }, { status: 500 });
  }
}
