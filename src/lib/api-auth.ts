import { NextRequest } from 'next/server';
import { getAdminAuth, getAdminDb } from '../../config/firebase-admin';

/** Extract and verify a Firebase ID token from `Authorization: Bearer <token>`. Returns uid on success, null otherwise. */
export async function verifyFirebaseToken(req: NextRequest): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '').trim();
  if (!token) return null;
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}

/** Verify Firebase token AND check the uid exists in the `admins` collection. */
export async function verifyAdmin(req: NextRequest): Promise<string | null> {
  const uid = await verifyFirebaseToken(req);
  if (!uid) return null;
  try {
    const doc = await getAdminDb().collection('admins').doc(uid).get();
    return doc.exists ? uid : null;
  } catch {
    return null;
  }
}

/** Check the `X-Internal-Secret` header against the given env var (defaults to INTERNAL_API_SECRET). Used for server-to-server calls. */
export function verifyInternalSecret(req: NextRequest, envVar: string = 'INTERNAL_API_SECRET'): boolean {
  const secret = process.env[envVar];
  if (!secret) return false;
  return req.headers.get('X-Internal-Secret') === secret;
}

/** Return the real client IP, accounting for Vercel's forwarded headers. */
export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}
