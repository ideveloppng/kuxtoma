import { NextRequest } from 'next/server';
import { getAdminAuth, getAdminDb } from '../../config/firebase-admin';
import { getStoreTypeConfig } from './storeTypes';
import { verifyAdmin, verifyFirebaseToken, verifyInternalSecret } from './api-auth';

type Data = Record<string, unknown>;
/** `once` names an email that must go out a single time. */
export type Allowed = { data: Data; once?: string };

const DAY = 24 * 60 * 60 * 1000;
const madeAt = (d: { data(): Data }) => (d.data().createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;

/**
 * Who may send a protected email, and what it may say.
 * The server and admins send what they like. Anyone else can only set off the few emails about
 * themselves, and those are written from the database, never from what the browser sent.
 */
export async function allowProtectedEmail(req: NextRequest, type: string, sent: Data): Promise<Allowed | null> {
  if (verifyInternalSecret(req)) return { data: sent };
  const uid = await verifyFirebaseToken(req);
  if (!uid) return null;
  if (type === 'admin_plan_upgrade') return planUpgrade(uid);
  if (type === 'admin_new_vendor') return newShop(uid);
  if (type === 'admin_new_influencer' || type === 'influencer_welcome') return influencer(uid, type);
  return (await verifyAdmin(req)) ? { data: sent } : null;
}

async function newShop(uid: string): Promise<Allowed | null> {
  const snap = await getAdminDb().collection('stores').where('vendorId', '==', uid).get();
  const latest = [...snap.docs].sort((a, b) => madeAt(b) - madeAt(a))[0];
  if (!latest || Date.now() - madeAt(latest) > DAY) return null;
  const store = latest.data();
  return {
    once: `admin_new_vendor_${latest.id}`,
    data: {
      storeName:   store.name ?? '',
      vendorEmail: store.vendorEmail || store.contactEmail || '',
      phone:       store.contactPhone || store.whatsappNumber || '',
      shopType:    getStoreTypeConfig(store.storeType).label,
      category:    store.category ?? '',
      slug:        store.slug ?? '',
      live:        store.status === 'approved',
    },
  };
}

async function planUpgrade(uid: string): Promise<Allowed | null> {
  const db = getAdminDb();
  const snap = await db.collection('subscriptionRequests').where('vendorId', '==', uid).get();
  const latest = [...snap.docs].sort((a, b) => madeAt(b) - madeAt(a))[0];
  if (!latest || Date.now() - madeAt(latest) > DAY) return null;

  const request = latest.data();
  const store = (await db.collection('stores').doc(String(request.storeId)).get()).data();
  if (!store || store.vendorId !== uid) return null;
  return {
    once: `admin_plan_upgrade_${latest.id}`,
    data: {
      storeName:     store.name ?? '',
      vendorEmail:   store.vendorEmail ?? '',
      currentPlan:   request.currentPlan ?? 'starter',
      requestedPlan: request.requestedPlan ?? '',
      amount:        [request.amount, request.billingPeriod && `(${request.billingPeriod})`].filter(Boolean).join(' '),
      // The store itself says whether the plan is already on; the request could claim anything
      alreadyActive: store.plan === request.requestedPlan && request.paymentMethod !== 'bank_transfer',
    },
  };
}

async function influencer(uid: string, type: string): Promise<Allowed | null> {
  const [doc, user] = await Promise.all([
    getAdminDb().collection('influencers').doc(uid).get(),
    getAdminAuth().getUser(uid).catch(() => null),
  ]);
  const profile = doc.data();
  // Only for people who have just signed up, and only to the address they signed up with
  if (!profile || !user?.email || Date.now() - Date.parse(user.metadata.creationTime) > DAY) return null;
  return {
    once: `${type}_${uid}`,
    data: { influencerName: profile.name ?? '', influencerEmail: user.email, referralCode: profile.referralCode ?? '' },
  };
}

/** Make typed text safe to place inside an email, however deep it sits. */
export function escapeForHtml<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') as T;
  }
  if (Array.isArray(value)) return value.map(escapeForHtml) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, escapeForHtml(v)])) as T;
  }
  return value;
}
