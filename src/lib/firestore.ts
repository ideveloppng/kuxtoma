import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  setDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { db } from '../../config/firebase';
import type { Store, Product, Order, UserProfile, OrderStatus, Category } from './types';

// ─── Users ────────────────────────────────────────────────────────────────────
// Each role lives in its own collection: vendors / customers / admins.
// The legacy 'users' collection is checked last so existing dev data still loads.

function roleCollection(role?: string | null): string {
  if (role === 'admin')    return 'admins';
  if (role === 'customer') return 'customers';
  return 'vendors'; // default for vendor role
}

const COLLECTION_ROLE: Record<string, string> = {
  vendors:   'vendor',
  customers: 'customer',
  admins:    'admin',
};

export async function getUser(uid: string): Promise<UserProfile | null> {
  for (const col of ['vendors', 'customers', 'admins', 'users']) {
    const snap = await getDoc(doc(db, col, uid));
    if (!snap.exists()) continue;
    const data = snap.data() as UserProfile;
    // Inject role from the collection name so empty docs (e.g. a manually
    // created admins/{uid} with no fields) still resolve to the correct role.
    if (!data.role && COLLECTION_ROLE[col]) {
      data.role = COLLECTION_ROLE[col] as UserProfile['role'];
    }
    return data;
  }
  return null;
}

export async function setUser(uid: string, data: Partial<UserProfile>, role?: string) {
  const col = roleCollection(role ?? data.role);
  const ref = doc(db, col, uid);
  const existing = await getDoc(ref);
  await setDoc(ref, {
    ...data,
    updatedAt: serverTimestamp(),
    // Only set createdAt on first write so it's always present for orderBy queries
    ...(!existing.exists() ? { createdAt: serverTimestamp() } : {}),
  }, { merge: true });
}

export async function getAllCustomersForStore(storeId: string): Promise<UserProfile[]> {
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'customers'), orderBy('updatedAt', 'desc'))
  );
  return snap.docs.map((d) => d.data() as UserProfile);
}

export async function upsertStoreCustomer(
  storeId: string,
  customerId: string,
  data: { uid: string; displayName: string; email: string; phone?: string; address?: string }
) {
  const ref = doc(db, 'stores', storeId, 'customers', customerId);
  const existing = await getDoc(ref);
  await setDoc(ref, {
    ...data,
    updatedAt: serverTimestamp(),
    ...(!existing.exists() ? { createdAt: serverTimestamp() } : {}),
  }, { merge: true });
}

// Firestore rejects `undefined` field values — strip them before every write.
function clean<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as Partial<T>;
}

// ─── Stores ───────────────────────────────────────────────────────────────────

export async function getStore(storeId: string): Promise<Store | null> {
  const snap = await getDoc(doc(db, 'stores', storeId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Store) : null;
}

export async function getStoreByVendorId(vendorId: string): Promise<Store | null> {
  const q = query(collection(db, 'stores'), where('vendorId', '==', vendorId), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Store;
}

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const q = query(collection(db, 'stores'), where('slug', '==', slug), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Store;
}

export async function getAllStores(): Promise<Store[]> {
  const snap = await getDocs(query(collection(db, 'stores'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Store));
}

// Returns true if the slug is free (or belongs to excludeStoreId — used when a vendor edits their own slug)
export async function checkSlugAvailable(slug: string, excludeStoreId?: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'stores'), where('slug', '==', slug), limit(1)));
  if (snap.empty) return true;
  return !!excludeStoreId && snap.docs[0].id === excludeStoreId;
}

export async function createStore(data: Omit<Store, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores'), {
    ...clean(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateStore(storeId: string, data: Partial<Store>) {
  await updateDoc(doc(db, 'stores', storeId), { ...clean(data), updatedAt: serverTimestamp() });
}

export async function deleteStore(storeId: string) {
  await deleteDoc(doc(db, 'stores', storeId));
}

// ─── Products (stores/{storeId}/products subcollection) ───────────────────────

export async function getProductsForStore(storeId: string): Promise<Product[]> {
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'products'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
}

export async function getProduct(storeId: string, productId: string): Promise<Product | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'products', productId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Product) : null;
}

export async function createProduct(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', data.storeId, 'products'), {
    ...clean(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateProduct(storeId: string, productId: string, data: Partial<Product>) {
  await updateDoc(doc(db, 'stores', storeId, 'products', productId), { ...clean(data), updatedAt: serverTimestamp() });
}

export async function deleteProduct(storeId: string, productId: string) {
  await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
}

// ─── Orders (stores/{storeId}/orders subcollection) ───────────────────────────

export async function getOrdersForStore(storeId: string): Promise<Order[]> {
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'orders'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
}

// Requires a collectionGroup composite index: customerId ASC + createdAt DESC
export async function getOrdersForCustomer(customerId: string): Promise<Order[]> {
  const q = query(
    collectionGroup(db, 'orders'),
    where('customerId', '==', customerId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
}

// Scoped to a single store — requires composite index: customerId ASC + createdAt DESC
export async function getOrdersForCustomerInStore(storeId: string, customerId: string): Promise<Order[]> {
  const q = query(
    collection(db, 'stores', storeId, 'orders'),
    where('customerId', '==', customerId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
}

export async function getAllOrders(): Promise<Order[]> {
  const stores = await getAllStores();
  if (stores.length === 0) return [];
  const perStore = await Promise.all(stores.map((s) => getOrdersForStore(s.id)));
  return perStore
    .flat()
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

export async function getOrder(storeId: string, orderId: string): Promise<Order | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'orders', orderId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Order) : null;
}

export async function createOrder(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', data.storeId, 'orders'), {
    ...clean(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await upsertStoreCustomer(data.storeId, data.customerId, {
    uid: data.customerId,
    displayName: data.customerName,
    email: data.customerEmail,
    phone: data.shippingAddress.phone,
    address: [data.shippingAddress.address, data.shippingAddress.city, data.shippingAddress.state]
      .filter(Boolean).join(', '),
  });
  return ref.id;
}

export async function updateOrderStatus(storeId: string, orderId: string, status: OrderStatus, extra?: Record<string, unknown>) {
  await updateDoc(doc(db, 'stores', storeId, 'orders', orderId), { status, ...extra, updatedAt: serverTimestamp() });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount);
}

export function formatDate(ts: Timestamp | null | undefined): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Categories (stores/{storeId}/categories subcollection) ───────────────────

export async function getCategories(storeId: string): Promise<Category[]> {
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'categories'), orderBy('createdAt', 'asc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category));
}

export async function createCategory(storeId: string, name: string): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'categories'), {
    name: name.trim(),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateCategory(storeId: string, categoryId: string, name: string) {
  await updateDoc(doc(db, 'stores', storeId, 'categories', categoryId), { name: name.trim() });
}

export async function deleteCategory(storeId: string, categoryId: string) {
  await deleteDoc(doc(db, 'stores', storeId, 'categories', categoryId));
}

// ─── Wishlist (stores/{storeId}/customers/{customerId}.wishlist) ───────────────

export async function getWishlist(storeId: string, customerId: string): Promise<string[]> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'customers', customerId));
  return snap.exists() ? ((snap.data().wishlist as string[]) ?? []) : [];
}

export async function addToWishlist(storeId: string, customerId: string, productId: string) {
  await setDoc(
    doc(db, 'stores', storeId, 'customers', customerId),
    { wishlist: arrayUnion(productId) },
    { merge: true }
  );
}

export async function removeFromWishlist(storeId: string, customerId: string, productId: string) {
  await updateDoc(
    doc(db, 'stores', storeId, 'customers', customerId),
    { wishlist: arrayRemove(productId) }
  );
}

// ─── Platform config (pricing plans) ─────────────────────────────────────────

import type { PlanDefinition } from './types';

export async function getPlatformPlans(): Promise<PlanDefinition[] | null> {
  const snap = await getDoc(doc(db, 'platformConfig', 'plans'));
  return snap.exists() ? (snap.data().plans as PlanDefinition[]) : null;
}

export async function savePlatformPlans(plans: PlanDefinition[]) {
  await setDoc(doc(db, 'platformConfig', 'plans'), { plans });
}
