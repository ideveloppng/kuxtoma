import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getAdminAuth, getAdminDb } from '../../../../../config/firebase-admin';
import { resolveMergeTags, bodyToHtml, getStoreUrl, getFirstName, type VendorMergeData } from '../../../../lib/mergeTags';

const FROM     = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <onboarding@resend.dev>';
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';
const resend   = new Resend(process.env.RESEND_API_KEY);

function buildEmailHtml(resolvedSubject: string, resolvedBody: string): string {
  const htmlBody = bodyToHtml(resolvedBody);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${resolvedSubject}</title>
</head>
<body style="margin:0;padding:0;background:#EFEFEF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#EFEFEF;">
<tr><td align="center" style="padding:32px 16px;">
<table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#fff;border:1px solid #DEDEDE;">
  <tr><td style="height:4px;background:linear-gradient(90deg,#6B6CF4 0%,#9B9CF9 100%);font-size:0;">&nbsp;</td></tr>
  <tr><td style="background:#0A0A0A;padding:20px 32px;"><span style="font-size:18px;font-weight:800;color:#fff;letter-spacing:-0.5px;">Kuxtoma</span></td></tr>
  <tr>
    <td style="padding:32px;">
      <div style="font-size:15px;line-height:1.75;color:#3A3A3A;">${htmlBody}</div>
    </td>
  </tr>
  <tr>
    <td style="padding:20px 32px;border-top:1px solid #E5E5E5;text-align:center;">
      <p style="margin:0;font-size:11px;color:#9999AA;">
        <a href="${BASE_URL}/vendor" style="color:#9999AA;">Vendor Dashboard</a> &middot;
        <a href="${BASE_URL}/contact" style="color:#9999AA;">Contact Support</a>
      </p>
      <p style="margin:8px 0 0;font-size:11px;color:#BBBBCC;">
        © ${new Date().getFullYear()} Kuxtoma. All rights reserved.<br>
        <span style="color:#CCCCDD;">To stop receiving emails from Kuxtoma, reply with "Unsubscribe".</span>
      </p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

async function buildMergeData(db: FirebaseFirestore.Firestore, storeId: string): Promise<VendorMergeData | null> {
  const storeDoc = await db.collection('stores').doc(storeId).get();
  if (!storeDoc.exists) return null;

  const store = storeDoc.data()!;
  const vendorId: string = store.vendorId;

  // Fetch user profile (checks vendors collection first, falls back to users)
  let displayName = '';
  const vendorDoc = await db.collection('vendors').doc(vendorId).get();
  if (vendorDoc.exists) {
    displayName = vendorDoc.data()?.displayName ?? '';
  } else {
    const userDoc = await db.collection('users').doc(vendorId).get();
    displayName = userDoc.data()?.displayName ?? '';
  }

  const [productsSnap, categoriesSnap] = await Promise.all([
    db.collection('stores').doc(storeId).collection('products').limit(1).get(),
    db.collection('stores').doc(storeId).collection('categories').limit(1).get(),
  ]);

  const hasPayment  = !!(store.bankAccountNumber || store.paystackSubaccountCode || store.stripePublicKey);
  const hasDelivery = !!(store.deliveryZones?.length || store.defaultDeliveryFee !== undefined);
  const hasCustomUrl = !!store.subdomain;

  return {
    firstName:    getFirstName(displayName),
    storeName:    store.name ?? 'your store',
    storeUrl:     getStoreUrl(store.slug, store.subdomain),
    storeSlug:    store.slug ?? '',
    dashboardUrl: `${BASE_URL}/vendor`,
    hasProducts:  !productsSnap.empty,
    hasPayment,
    hasDelivery,
    hasCustomUrl,
  };
}

export async function POST(req: NextRequest) {
  try {
    // Verify admin
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const adminAuth = getAdminAuth();
    const decoded   = await adminAuth.verifyIdToken(token);

    const db = getAdminDb();
    // Admins can live in 'admins' collection (doc existence = admin) or have role:'admin' elsewhere
    const adminColDoc = await db.collection('admins').doc(decoded.uid).get();
    if (!adminColDoc.exists) {
      let isAdmin = false;
      for (const col of ['users', 'vendors']) {
        const d = await db.collection(col).doc(decoded.uid).get();
        if (d.exists && d.data()?.role === 'admin') { isAdmin = true; break; }
      }
      if (!isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { subject, body, storeIds, templateId, templateName, segment } = await req.json() as {
      subject:       string;
      body:          string;
      storeIds:      string[];
      templateId?:   string;
      templateName?: string;
      segment?:      string;
    };

    if (!subject?.trim() || !body?.trim()) {
      return NextResponse.json({ error: 'Subject and body are required' }, { status: 400 });
    }
    if (!Array.isArray(storeIds) || storeIds.length === 0) {
      return NextResponse.json({ error: 'No recipients provided' }, { status: 400 });
    }

    // Build merge data for all stores in parallel
    const mergeDataResults = await Promise.all(storeIds.map((id) => buildMergeData(db, id)));

    // Pair each store with its merge data, skip stores we couldn't resolve
    const emailPayloads: { email: string; resolvedSubject: string; resolvedBody: string }[] = [];

    for (let i = 0; i < storeIds.length; i++) {
      const storeId = storeIds[i];
      const merge   = mergeDataResults[i];
      if (!merge) continue;

      const storeDoc = await db.collection('stores').doc(storeId).get();
      const email: string = storeDoc.data()?.vendorEmail ?? '';
      if (!email) continue;

      const resolvedSubject = resolveMergeTags(subject, merge);
      const resolvedBody    = resolveMergeTags(body, merge);

      emailPayloads.push({ email, resolvedSubject, resolvedBody });
    }

    if (emailPayloads.length === 0) {
      return NextResponse.json({ error: 'No valid recipients after resolving data' }, { status: 400 });
    }

    // Send in batches of 100 (Resend limit)
    const BATCH = 100;
    let sent = 0;

    for (let i = 0; i < emailPayloads.length; i += BATCH) {
      const chunk = emailPayloads.slice(i, i + BATCH);
      await resend.batch.send(
        chunk.map(({ email, resolvedSubject, resolvedBody }) => ({
          from:    FROM,
          to:      email,
          subject: resolvedSubject,
          html:    buildEmailHtml(resolvedSubject, resolvedBody),
        }))
      );
      sent += chunk.length;
    }

    // Write broadcast log
    await db.collection('broadcastLogs').add({
      templateId:      templateId ?? '',
      templateName:    templateName ?? 'Custom',
      subject:         subject,
      segment:         segment ?? 'custom',
      recipientCount:  sent,
      adminUid:        decoded.uid,
      adminEmail:      decoded.email ?? '',
      sentAt:          new Date(),
    });

    return NextResponse.json({ sent });
  } catch (err) {
    console.error('[broadcast]', err);
    return NextResponse.json({ error: 'Failed to send broadcast' }, { status: 500 });
  }
}
