// Re-exports all Firestore functions, bound to the mobile Firebase instance.
// This mirrors src/lib/firestore.ts but imports db/storage from the local firebase init.

import {
  collection, collectionGroup, doc,
  getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, serverTimestamp, Timestamp,
  runTransaction, increment, onSnapshot, writeBatch, setDoc,
  arrayUnion, arrayRemove,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from './firebase';
import type {
  Store, Product, Order, UserProfile, OrderStatus, Category,
  DiscountCode, Referral, ReferralWithdrawal,
  ContactMessage, EmailTemplate,
} from '@kuxtoma/core';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function clean<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as T;
}

function roleCollection(role?: string | null): string {
  if (role === 'admin')      return 'admins';
  if (role === 'customer')   return 'customers';
  if (role === 'influencer') return 'influencers';
  return 'vendors';
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function getUser(uid: string): Promise<UserProfile | null> {
  const collections = ['admins', 'vendors', 'customers', 'influencers', 'users'];
  for (const col of collections) {
    const snap = await getDoc(doc(db, col, uid));
    if (snap.exists()) {
      const COLLECTION_ROLE: Record<string, string> = {
        admins: 'admin', vendors: 'vendor', customers: 'customer', influencers: 'influencer',
      };
      return { uid, ...snap.data(), role: snap.data().role ?? COLLECTION_ROLE[col] } as UserProfile;
    }
  }
  return null;
}

export async function setUser(
  uid: string,
  data: Partial<UserProfile>,
  role?: string
): Promise<void> {
  const col = roleCollection(role ?? data.role);
  const ref2 = doc(db, col, uid);
  const snap = await getDoc(ref2);
  await setDoc(ref2, clean({
    ...data,
    uid,
    ...(snap.exists() ? {} : { createdAt: serverTimestamp() }),
    updatedAt: serverTimestamp(),
  }), { merge: true });
}

// ─── Stores ───────────────────────────────────────────────────────────────────

export async function getStore(storeId: string): Promise<Store | null> {
  const snap = await getDoc(doc(db, 'stores', storeId));
  return snap.exists() ? { id: snap.id, ...snap.data() } as Store : null;
}

export async function getStoreByVendorId(vendorId: string): Promise<Store | null> {
  const snap = await getDocs(query(collection(db, 'stores'), where('vendorId', '==', vendorId), limit(1)));
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Store;
}

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const snap = await getDocs(query(collection(db, 'stores'), where('slug', '==', slug), limit(1)));
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Store;
}

export async function createStore(data: Omit<Store, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref2 = await addDoc(collection(db, 'stores'), clean({
    ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  return ref2.id;
}

export async function updateStore(storeId: string, data: Partial<Store>): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId), clean({ ...data, updatedAt: serverTimestamp() }));
}

export async function checkSlugAvailable(slug: string, excludeStoreId?: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'stores'), where('slug', '==', slug)));
  if (snap.empty) return true;
  if (excludeStoreId && snap.docs.length === 1 && snap.docs[0].id === excludeStoreId) return true;
  return false;
}

// ─── Products ─────────────────────────────────────────────────────────────────

export async function getProductsForStore(storeId: string): Promise<Product[]> {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'products'),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as Product);
}

export async function getProduct(storeId: string, productId: string): Promise<Product | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'products', productId));
  return snap.exists() ? { id: snap.id, ...snap.data() } as Product : null;
}

export async function createProduct(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref2 = await addDoc(collection(db, 'stores', data.storeId, 'products'), clean({
    ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  return ref2.id;
}

export async function updateProduct(storeId: string, productId: string, data: Partial<Product>): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'products', productId), clean({
    ...data, updatedAt: serverTimestamp(),
  }));
}

export async function deleteProduct(storeId: string, productId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
}

// ─── Orders ───────────────────────────────────────────────────────────────────

export async function getOrdersForStore(storeId: string): Promise<Order[]> {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'orders'),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as Order);
}

export async function getOrder(storeId: string, orderId: string): Promise<Order | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'orders', orderId));
  return snap.exists() ? { id: snap.id, ...snap.data() } as Order : null;
}

export async function updateOrderStatus(
  storeId: string,
  orderId: string,
  status: OrderStatus,
  extra?: Record<string, unknown>
): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'orders', orderId), clean({
    status, ...extra, updatedAt: serverTimestamp(),
  }));
}

// ─── Categories ───────────────────────────────────────────────────────────────

export async function getCategories(storeId: string): Promise<Category[]> {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'categories'),
    orderBy('createdAt', 'asc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as Category);
}

export async function createCategory(storeId: string, name: string): Promise<string> {
  const ref2 = await addDoc(collection(db, 'stores', storeId, 'categories'), {
    name, createdAt: serverTimestamp(),
  });
  return ref2.id;
}

export async function updateCategory(storeId: string, categoryId: string, name: string): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'categories', categoryId), { name });
}

export async function deleteCategory(storeId: string, categoryId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'categories', categoryId));
}

// ─── Discount Codes ───────────────────────────────────────────────────────────

export async function getDiscountCodes(storeId: string): Promise<DiscountCode[]> {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'discountCodes'),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as DiscountCode);
}

export async function createDiscountCode(
  storeId: string,
  data: Omit<DiscountCode, 'id' | 'storeId' | 'usedCount' | 'createdAt'>
): Promise<string> {
  const ref2 = await addDoc(collection(db, 'stores', storeId, 'discountCodes'), clean({
    ...data, storeId, usedCount: 0, createdAt: serverTimestamp(),
  }));
  return ref2.id;
}

export async function updateDiscountCode(
  storeId: string,
  codeId: string,
  data: Partial<DiscountCode>
): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'discountCodes', codeId), clean(data));
}

export async function deleteDiscountCode(storeId: string, codeId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'discountCodes', codeId));
}

// ─── Customers ────────────────────────────────────────────────────────────────

export async function getAllCustomersForStore(storeId: string) {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'customers'),
    orderBy('updatedAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getOrdersForCustomerInStore(storeId: string, customerEmail: string): Promise<Order[]> {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'orders'),
    where('customerEmail', '==', customerEmail),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as Order);
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

export async function getStoreProductReviews(storeId: string) {
  const snap = await getDocs(query(
    collectionGroup(db, 'reviews'),
    where('storeId', '==', storeId),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getOrdersWithRatings(storeId: string): Promise<Order[]> {
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'orders'),
    where('customerRating', '!=', null),
    orderBy('customerRating', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as Order);
}

// ─── Returns ──────────────────────────────────────────────────────────────────

export async function getReturnRequestsForStore(storeId: string) {
  const snap = await getDocs(query(
    collection(db, 'returnRequests'),
    where('storeId', '==', storeId),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function updateReturnRequest(requestId: string, data: object): Promise<void> {
  await updateDoc(doc(db, 'returnRequests', requestId), clean({ ...data, updatedAt: serverTimestamp() }));
}

// ─── Analytics ────────────────────────────────────────────────────────────────

export async function getAnalytics(storeId: string, days = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const dateStr = cutoff.toISOString().slice(0, 10);
  const snap = await getDocs(query(
    collection(db, 'stores', storeId, 'analytics'),
    where('__name__', '>=', dateStr),
    orderBy('__name__', 'asc')
  ));
  return snap.docs.map(d => ({ date: d.id, ...d.data() }));
}

// ─── Referrals ────────────────────────────────────────────────────────────────

export async function ensureReferralCode(uid: string): Promise<string> {
  const snap = await getDoc(doc(db, 'vendors', uid));
  if (snap.exists() && snap.data().referralCode) return snap.data().referralCode as string;
  const code = uid.slice(0, 8).toUpperCase();
  await updateDoc(doc(db, 'vendors', uid), { referralCode: code });
  return code;
}

export async function getReferralsByVendor(vendorId: string): Promise<Referral[]> {
  const snap = await getDocs(query(
    collection(db, 'referrals'),
    where('referrerId', '==', vendorId),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as Referral);
}

export async function createReferralWithdrawal(data: Omit<ReferralWithdrawal, 'id' | 'createdAt' | 'status'>): Promise<void> {
  await addDoc(collection(db, 'referralWithdrawals'), clean({
    ...data, status: 'pending', createdAt: serverTimestamp(),
  }));
}

export async function getReferralWithdrawalsByVendor(vendorId: string): Promise<ReferralWithdrawal[]> {
  const snap = await getDocs(query(
    collection(db, 'referralWithdrawals'),
    where('vendorId', '==', vendorId),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }) as ReferralWithdrawal);
}

// ─── Subscription / Plan ──────────────────────────────────────────────────────

export async function getVendorSubscriptionRequests(vendorId: string) {
  const snap = await getDocs(query(
    collection(db, 'subscriptionRequests'),
    where('vendorId', '==', vendorId),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getPlatformPlans() {
  const snap = await getDoc(doc(db, 'platformConfig', 'plans'));
  return snap.exists() ? snap.data().plans ?? [] : [];
}

export async function getPlatformPaymentConfig() {
  const snap = await getDoc(doc(db, 'platformConfig', 'paymentConfig'));
  return snap.exists() ? snap.data() : null;
}

export async function getActivePromosForPlan(planId: string) {
  const now = Timestamp.now();
  const snap = await getDocs(query(
    collection(db, 'planPromos'),
    where('isActive', '==', true),
    where('applicablePlans', 'array-contains', planId)
  ));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter((p: any) => !p.expiresAt || p.expiresAt.toMillis() > now.toMillis())
    .filter((p: any) => !p.maxUses || p.usedCount < p.maxUses);
}

// ─── Storage Upload ───────────────────────────────────────────────────────────

export async function uploadImage(
  uri: string,
  path: string
): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob);
  return getDownloadURL(storageRef);
}

export async function deleteStorageFile(url: string): Promise<void> {
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch { /* ignore */ }
}

// ─── Influencer / Partner ─────────────────────────────────────────────────────

export async function getInfluencer(uid: string) {
  const snap = await getDoc(doc(db, 'influencers', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function updateInfluencer(uid: string, data: object): Promise<void> {
  await updateDoc(doc(db, 'influencers', uid), clean({ ...data, updatedAt: serverTimestamp() }));
}

export async function getInfluencerCommissionsByInfluencer(influencerId: string) {
  const snap = await getDocs(query(
    collection(db, 'influencerCommissions'),
    where('influencerId', '==', influencerId),
    orderBy('createdAt', 'desc')
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function saveContactMessage(data: Omit<ContactMessage, 'id' | 'createdAt' | 'read'>): Promise<void> {
  await addDoc(collection(db, 'contactMessages'), {
    ...data, read: false, createdAt: serverTimestamp(),
  });
}

// ─── Help Articles ────────────────────────────────────────────────────────────

export async function getHelpArticles(publishedOnly = true) {
  const q = publishedOnly
    ? query(collection(db, 'helpArticles'), where('isPublished', '==', true), orderBy('order', 'asc'))
    : query(collection(db, 'helpArticles'), orderBy('order', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─── Push notification tokens ─────────────────────────────────────────────────

export async function registerPushToken(uid: string, token: string): Promise<void> {
  await updateDoc(doc(db, 'vendors', uid), {
    expoPushTokens: arrayUnion(token),
    updatedAt: serverTimestamp(),
  });
}

export async function unregisterPushToken(uid: string, token: string): Promise<void> {
  await updateDoc(doc(db, 'vendors', uid), {
    expoPushTokens: arrayRemove(token),
    updatedAt: serverTimestamp(),
  });
}
