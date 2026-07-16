import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb, getAdminAuth } from '../../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const EXPO_PUSH_URL = 'https://exp.host/api/v2/push/send';
const CHUNK_SIZE = 100; // Expo max per request

interface SendBody {
  title: string;
  body: string;
  target: 'all' | 'plan' | 'vendor';
  targetPlan?: string;
  targetVendorUid?: string;
  data?: Record<string, string>;
}

async function verifyAdmin(req: NextRequest): Promise<string | null> {
  const auth = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!auth) return null;
  try {
    const decoded = await getAdminAuth().verifyIdToken(auth);
    const db = getAdminDb();
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    return adminDoc.exists ? decoded.uid : null;
  } catch {
    return null;
  }
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

export async function POST(req: NextRequest) {
  const adminUid = await verifyAdmin(req);
  if (!adminUid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { title, body, target, targetPlan, targetVendorUid, data }: SendBody = await req.json();
  if (!title?.trim() || !body?.trim()) {
    return NextResponse.json({ error: 'Title and body are required' }, { status: 400 });
  }

  const db = getAdminDb();

  // ── Collect tokens ──────────────────────────────────────────────────────────
  const tokens: string[] = [];
  let targetVendorName = '';

  if (target === 'vendor' && targetVendorUid) {
    const snap = await db.collection('vendors').doc(targetVendorUid).get();
    if (snap.exists) {
      const d = snap.data()!;
      targetVendorName = d.displayName ?? d.email ?? targetVendorUid;
      (d.expoPushTokens ?? []).forEach((t: string) => tokens.push(t));
    }
  } else {
    let q = db.collection('vendors') as FirebaseFirestore.Query;
    if (target === 'plan' && targetPlan) {
      // We join via stores — get store vendorIds for the plan, then fetch their tokens
      const storeSnap = await db.collection('stores').where('plan', '==', targetPlan).get();
      const vendorIds = storeSnap.docs.map((d) => d.data().vendorId as string);
      // Firestore 'in' limit is 30; chunk if needed
      const idChunks = chunk(vendorIds, 30);
      for (const ids of idChunks) {
        if (ids.length === 0) continue;
        const vSnap = await db.collection('vendors').where('__name__', 'in', ids).get();
        vSnap.docs.forEach((d) => {
          (d.data().expoPushTokens ?? []).forEach((t: string) => tokens.push(t));
        });
      }
    } else {
      // All vendors
      const snap = await q.get();
      snap.docs.forEach((d) => {
        (d.data().expoPushTokens ?? []).forEach((t: string) => tokens.push(t));
      });
    }
  }

  if (tokens.length === 0) {
    return NextResponse.json({ message: 'No registered devices found', sent: 0, failed: 0 });
  }

  // ── Send in chunks of 100 ──────────────────────────────────────────────────
  let sentCount = 0;
  let failedCount = 0;
  const expoPushTokens = tokens.filter((t) => t.startsWith('ExponentPushToken['));

  for (const tokenChunk of chunk(expoPushTokens, CHUNK_SIZE)) {
    const messages = tokenChunk.map((to) => ({
      to,
      title,
      body,
      sound: 'default',
      data: data ?? {},
    }));

    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages),
      });
      const result = await res.json();
      if (result.data) {
        result.data.forEach((r: { status: string }) => {
          if (r.status === 'ok') sentCount++;
          else failedCount++;
        });
      }
    } catch {
      failedCount += tokenChunk.length;
    }
  }

  // ── Log to Firestore ───────────────────────────────────────────────────────
  await db.collection('pushNotificationLogs').add({
    title,
    body,
    target,
    ...(targetPlan ? { targetPlan } : {}),
    ...(targetVendorUid ? { targetVendorUid, targetVendorName } : {}),
    sentCount,
    failedCount,
    sentAt: FieldValue.serverTimestamp(),
    sentByUid: adminUid,
  });

  return NextResponse.json({ message: 'Sent', sent: sentCount, failed: failedCount });
}

// ── GET: return notification history ─────────────────────────────────────────
export async function GET(req: NextRequest) {
  const adminUid = await verifyAdmin(req);
  if (!adminUid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getAdminDb();
  const snap = await db.collection('pushNotificationLogs')
    .orderBy('sentAt', 'desc')
    .limit(50)
    .get();

  const logs = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      sentAt: data.sentAt?.toMillis?.() ?? null,
    };
  });

  return NextResponse.json({ logs });
}
