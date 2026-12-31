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
  runTransaction,
  increment,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../config/firebase';
import type { Store, Product, Order, UserProfile, OrderStatus, Category, DiscountCode, Referral, ReferralWithdrawal, Influencer, InfluencerCommission, InfluencerCommissionStatus, InfluencerSettings, ContactMessage, EmailTemplate, BroadcastLog, HelpArticle, FashionCategory, FashionStyle, FashionMeasurementTemplate, MeasurementTemplate, CustomOrder, CustomOrderStatus, SalonCategory, SalonService, SalonAvailability, BlockedSlot, Appointment, AppointmentStatus } from './types';

// ─── Users ────────────────────────────────────────────────────────────────────
// Each role lives in its own collection: vendors / customers / admins.
// The legacy 'users' collection is checked last so existing dev data still loads.

function roleCollection(role?: string | null): string {
  if (role === 'admin')      return 'admins';
  if (role === 'customer')   return 'customers';
  if (role === 'influencer') return 'influencers';
  return 'vendors'; // default for vendor role
}

const COLLECTION_ROLE: Record<string, string> = {
  vendors:     'vendor',
  customers:   'customer',
  admins:      'admin',
  influencers: 'influencer',
};

export async function getUser(uid: string): Promise<UserProfile | null> {
  for (const col of ['vendors', 'customers', 'admins', 'influencers', 'users']) {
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

export function subscribeToAllStores(
  callback: (stores: Store[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, 'stores'), orderBy('createdAt', 'desc'));
  return onSnapshot(q,
    (snap) => { callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Store))); },
    (err) => { console.error('[subscribeToAllStores]', err); onError?.(err); }
  );
}

// Returns true if the slug is free (or belongs to excludeStoreId — used when a vendor edits their own slug)
export async function checkSlugAvailable(slug: string, excludeStoreId?: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'stores'), where('slug', '==', slug), limit(1)));
  if (snap.empty) return true;
  return !!excludeStoreId && snap.docs[0].id === excludeStoreId;
}

export async function checkSubdomainAvailable(subdomain: string, excludeStoreId?: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'stores'), where('subdomain', '==', subdomain), limit(1)));
  if (snap.empty) return true;
  return !!excludeStoreId && snap.docs[0].id === excludeStoreId;
}

export async function getStoreByCustomDomain(domain: string): Promise<Store | null> {
  const q = query(collection(db, 'stores'), where('customDomain', '==', domain), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Store;
}

export async function getStoresWithCustomDomains(): Promise<Store[]> {
  const q = query(collection(db, 'stores'), where('customDomain', '!=', null), orderBy('customDomain'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Store));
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
  // Deleting a store does not delete what is stored under it, so remove its secret keys too.
  const batch = writeBatch(db);
  batch.delete(doc(db, 'stores', storeId, 'private', 'payment'));
  batch.delete(doc(db, 'stores', storeId));
  await batch.commit();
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
  try {
    await upsertStoreCustomer(data.storeId, data.customerId, {
      uid: data.customerId,
      displayName: data.customerName,
      email: data.customerEmail,
      phone: data.shippingAddress.phone,
      address: [data.shippingAddress.address, data.shippingAddress.city, data.shippingAddress.state]
        .filter(Boolean).join(', '),
    });
  } catch {
    // Non-fatal: order already persisted; customer profile update is best-effort
  }
  return ref.id;
}

// Atomic order creation: checks stock, decrements it, and creates the order all in
// one Firestore transaction. If any item is out of stock the whole thing aborts and
// the error message names the specific product. Use this instead of createOrder for
// all customer-facing checkouts.
export async function createOrderAtomic(
  data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const productRefs = data.items.map((item) =>
    doc(db, 'stores', data.storeId, 'products', item.productId)
  );
  const orderRef = doc(collection(db, 'stores', data.storeId, 'orders'));

  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(productRefs.map((r) => tx.get(r)));

    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const snap = snaps[i];
      if (!snap.exists()) throw new Error(`"${item.productName}" is no longer available`);
      const p = snap.data() as Product;

      // Menu items (restaurants) can be switched off or sold out without touching stock.
      if (p.isActive === false || p.isSoldOut) throw new Error(`"${item.productName}" is not available right now`);
      if (p.trackStock === false) continue;

      if (item.variantId && p.variants?.length) {
        const variant = p.variants.find((v) => v.id === item.variantId);
        if (!variant || variant.stock < item.quantity) {
          throw new Error(`"${item.productName}"${item.variantLabel ? ` (${item.variantLabel})` : ''} is out of stock`);
        }
      } else {
        if (p.stock < item.quantity) {
          throw new Error(`"${item.productName}" is out of stock`);
        }
      }
    }

    tx.set(orderRef, {
      ...clean(data),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const p = snaps[i].data() as Product;
      const ref = productRefs[i];
      if (p.trackStock === false) continue;

      if (item.variantId && p.variants?.length) {
        const updated = p.variants.map((v) =>
          v.id === item.variantId ? { ...v, stock: v.stock - item.quantity } : v
        );
        tx.update(ref, {
          variants: updated,
          stock: updated.reduce((s, v) => s + v.stock, 0),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, { stock: p.stock - item.quantity, updatedAt: serverTimestamp() });
      }
    }
  });

  try {
    await upsertStoreCustomer(data.storeId, data.customerId, {
      uid: data.customerId,
      displayName: data.customerName,
      email: data.customerEmail,
      phone: data.shippingAddress.phone,
      address: [data.shippingAddress.address, data.shippingAddress.city, data.shippingAddress.state]
        .filter(Boolean).join(', '),
    });
  } catch {}

  return orderRef.id;
}

export async function updateOrderStatus(storeId: string, orderId: string, status: OrderStatus, extra?: Record<string, unknown>) {
  await updateDoc(doc(db, 'stores', storeId, 'orders', orderId), { status, ...extra, updatedAt: serverTimestamp() });
}

export async function decrementProductStock(
  storeId: string,
  productId: string,
  qty: number,
  variantId?: string,
): Promise<{ oldStock: number; newStock: number }> {
  const ref = doc(db, 'stores', storeId, 'products', productId);
  let result = { oldStock: 0, newStock: 0 };

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const p = snap.data() as Product;

    if (variantId && p.variants?.length) {
      const oldStock = p.variants.find((v) => v.id === variantId)?.stock ?? 0;
      const updated = p.variants.map((v) =>
        v.id === variantId ? { ...v, stock: Math.max(0, v.stock - qty) } : v
      );
      const newStock = updated.find((v) => v.id === variantId)?.stock ?? 0;
      tx.update(ref, { variants: updated, stock: updated.reduce((s, v) => s + v.stock, 0), updatedAt: serverTimestamp() });
      result = { oldStock, newStock };
    } else {
      const oldStock = p.stock;
      const newStock = Math.max(0, oldStock - qty);
      tx.update(ref, { stock: newStock, updatedAt: serverTimestamp() });
      result = { oldStock, newStock };
    }
  });

  return result;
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

import type { PlanDefinition, PlatformPaymentConfig, SubscriptionRequest, ProductReview, ReturnRequest, PlanPromo } from './types';

export async function getPlatformPlans(): Promise<PlanDefinition[] | null> {
  const snap = await getDoc(doc(db, 'platformConfig', 'plans'));
  return snap.exists() ? (snap.data().plans as PlanDefinition[]) : null;
}

export async function savePlatformPlans(plans: PlanDefinition[]) {
  await setDoc(doc(db, 'platformConfig', 'plans'), { plans });
}

export async function getPlatformPaymentConfig(): Promise<PlatformPaymentConfig | null> {
  const snap = await getDoc(doc(db, 'platformConfig', 'paymentConfig'));
  return snap.exists() ? (snap.data() as PlatformPaymentConfig) : null;
}

export async function savePlatformPaymentConfig(config: PlatformPaymentConfig) {
  await setDoc(doc(db, 'platformConfig', 'paymentConfig'), config);
}

/** Kept in its own document because saving the payment settings rewrites theirs. */
export async function getSubscriptionsOn(): Promise<boolean> {
  const snap = await getDoc(doc(db, 'platformConfig', 'subscriptions'));
  return snap.data()?.enabled !== false;
}

export async function saveSubscriptionsOn(enabled: boolean): Promise<void> {
  await setDoc(doc(db, 'platformConfig', 'subscriptions'), { enabled, updatedAt: serverTimestamp() });
}

export async function createSubscriptionRequest(
  data: Omit<SubscriptionRequest, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'subscriptionRequests'), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getSubscriptionRequests(): Promise<SubscriptionRequest[]> {
  const snap = await getDocs(
    query(collection(db, 'subscriptionRequests'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SubscriptionRequest));
}

export async function getVendorSubscriptionRequests(vendorId: string): Promise<SubscriptionRequest[]> {
  const snap = await getDocs(
    query(
      collection(db, 'subscriptionRequests'),
      where('vendorId', '==', vendorId),
      orderBy('createdAt', 'desc')
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SubscriptionRequest));
}

export async function updateSubscriptionRequest(
  requestId: string,
  data: Partial<Omit<SubscriptionRequest, 'id' | 'createdAt'>>
) {
  await updateDoc(doc(db, 'subscriptionRequests', requestId), {
    ...clean(data),
    updatedAt: serverTimestamp(),
  });
}

// ─── Product reviews ──────────────────────────────────────────────────────────

export async function getProductReviews(storeId: string, productId: string): Promise<ProductReview[]> {
  const snap = await getDocs(
    query(
      collection(db, 'stores', storeId, 'products', productId, 'reviews'),
      orderBy('createdAt', 'desc')
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProductReview));
}

export async function hasCustomerReviewed(storeId: string, productId: string, customerId: string): Promise<boolean> {
  const snap = await getDocs(
    query(
      collection(db, 'stores', storeId, 'products', productId, 'reviews'),
      where('customerId', '==', customerId),
      limit(1)
    )
  );
  return !snap.empty;
}

export async function createProductReview(
  storeId: string,
  productId: string,
  data: Omit<ProductReview, 'id' | 'createdAt'>
): Promise<void> {
  const productRef = doc(db, 'stores', storeId, 'products', productId);
  const reviewRef  = doc(collection(db, 'stores', storeId, 'products', productId, 'reviews'));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(productRef);
    const currentAvg   = (snap.data()?.avgRating   as number) ?? 0;
    const currentCount = (snap.data()?.reviewCount  as number) ?? 0;
    const newCount = currentCount + 1;
    const newAvg   = Math.round(((currentAvg * currentCount + data.rating) / newCount) * 10) / 10;

    tx.update(productRef, { avgRating: newAvg, reviewCount: newCount, updatedAt: serverTimestamp() });
    tx.set(reviewRef, { ...data, createdAt: serverTimestamp() });
  });
}

export async function getStoreProductReviews(storeId: string): Promise<ProductReview[]> {
  const snap = await getDocs(
    query(
      collectionGroup(db, 'reviews'),
      where('storeId', '==', storeId),
      orderBy('createdAt', 'desc')
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProductReview));
}

// ─── Order rating ─────────────────────────────────────────────────────────────

export async function rateOrder(
  storeId: string,
  orderId: string,
  score: number,
  comment: string
): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'orders', orderId), {
    customerRating: { score, comment, ratedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
}

// ─── Return requests ──────────────────────────────────────────────────────────

export async function createReturnRequest(data: {
  storeId: string;
  orderId: string;
  storeName: string;
  vendorEmail: string;
  customerName: string;
  customerEmail: string;
  customerWhatsapp?: string;
  reason: string;
}): Promise<void> {
  await addDoc(collection(db, 'returnRequests'), {
    ...data,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'stores', data.storeId, 'orders', data.orderId), {
    returnRequestedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getReturnRequestsForStore(storeId: string): Promise<ReturnRequest[]> {
  const snap = await getDocs(
    query(
      collection(db, 'returnRequests'),
      where('storeId', '==', storeId),
      orderBy('createdAt', 'desc')
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReturnRequest));
}

export async function updateReturnRequest(
  requestId: string,
  data: { status?: 'open' | 'resolved'; notes?: string }
) {
  await updateDoc(doc(db, 'returnRequests', requestId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

// ─── Plan promo codes ─────────────────────────────────────────────────────────

export async function getPlanPromos(): Promise<PlanPromo[]> {
  const snap = await getDocs(query(collection(db, 'planPromos'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlanPromo));
}

// Returns active, non-expired, non-exhausted promos applicable to the given plan.
// Fetches all active promos and filters client-side (can't OR-query applicablePlans in Firestore).
export async function getActivePromosForPlan(planId: string): Promise<PlanPromo[]> {
  const snap = await getDocs(
    query(collection(db, 'planPromos'), where('isActive', '==', true))
  );
  const now = new Date();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as PlanPromo))
    .filter((p) => {
      if (p.maxUses !== undefined && p.usedCount >= p.maxUses) return false;
      if (p.expiresAt && p.expiresAt.toDate() < now) return false;
      // empty applicablePlans = all plans; otherwise must include this plan
      if (p.applicablePlans.length > 0 && !p.applicablePlans.includes(planId)) return false;
      return true;
    });
}

export async function createPlanPromo(
  data: Omit<PlanPromo, 'id' | 'usedCount' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  // Strip undefined values — Firestore client SDK throws on undefined fields
  const clean = Object.fromEntries(
    Object.entries({ ...data, code: data.code.toUpperCase().trim() }).filter(([, v]) => v !== undefined)
  );
  const ref = await addDoc(collection(db, 'planPromos'), {
    ...clean,
    usedCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updatePlanPromo(id: string, data: Partial<Omit<PlanPromo, 'id' | 'createdAt'>>): Promise<void> {
  await updateDoc(doc(db, 'planPromos', id), { ...data, updatedAt: serverTimestamp() });
}

export async function deletePlanPromo(id: string): Promise<void> {
  await deleteDoc(doc(db, 'planPromos', id));
}

export async function validatePlanPromo(code: string, planId: string): Promise<PlanPromo | null> {
  const snap = await getDocs(
    query(collection(db, 'planPromos'), where('code', '==', code.toUpperCase().trim()), where('isActive', '==', true), limit(1))
  );
  if (snap.empty) return null;
  const promo = { id: snap.docs[0].id, ...snap.docs[0].data() } as PlanPromo;
  if (promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) return null;
  if (promo.expiresAt && promo.expiresAt.toDate() < new Date()) return null;
  if (promo.applicablePlans.length > 0 && !promo.applicablePlans.includes(planId)) return null;
  return promo;
}

export function applyPromoDiscount(originalNGN: number, promo: PlanPromo): number {
  if (promo.type === 'percentage') return Math.max(0, originalNGN * (1 - promo.value / 100));
  return Math.max(0, originalNGN - promo.value);
}

// ─── Analytics ────────────────────────────────────────────────────────────────

export interface DailyAnalytics {
  date: string;
  storeViews: number;
  productViews: Record<string, { count: number; name: string }>;
  cartAdds:     Record<string, { count: number; name: string }>;
}

// In-memory dedup set — lives for the tab session, resets on refresh.
// Key is only added after a successful write, so a failed write is retryable.
const _trackedEvents = new Set<string>();

export async function trackEvent(
  storeId: string,
  event: 'store_view' | 'product_view' | 'cart_add',
  product?: { id: string; name: string }
): Promise<void> {
  if (typeof window === 'undefined') return;

  // Deduplicate store_view and product_view — count each once per tab session
  const dedupKey = event !== 'cart_add'
    ? `${storeId}_${event}_${product?.id ?? ''}`
    : null;
  if (dedupKey && _trackedEvents.has(dedupKey)) return;

  const today = new Date().toISOString().split('T')[0];
  const ref   = doc(db, 'stores', storeId, 'analytics', today);

  if (event === 'store_view') {
    await setDoc(ref, { date: today, storeViews: increment(1) }, { merge: true });
  } else if (product) {
    // updateDoc required for dot-notation nested paths
    const ns = event === 'product_view' ? 'productViews' : 'cartAdds';
    const updates: Record<string, unknown> = {
      date: today,
      [`${ns}.${product.id}.count`]: increment(1),
      [`${ns}.${product.id}.name`]:  product.name,
    };
    try {
      await updateDoc(ref, updates);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'not-found') {
        const map = { [product.id]: { count: 1, name: product.name } };
        await setDoc(ref, {
          date: today,
          storeViews:   0,
          productViews: event === 'product_view' ? map : {},
          cartAdds:     event === 'cart_add'     ? map : {},
        });
      } else {
        console.error('[trackEvent]', event, code, err);
        return; // don't mark as tracked — allow retry on next visit
      }
    }
  }

  // Mark as tracked only after a successful write
  if (dedupKey) _trackedEvents.add(dedupKey);
}

export async function getAnalytics(storeId: string, days = 30): Promise<DailyAnalytics[]> {
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  const startStr = start.toISOString().split('T')[0];

  const snap = await getDocs(
    query(
      collection(db, 'stores', storeId, 'analytics'),
      where('date', '>=', startStr),
      orderBy('date', 'asc')
    )
  );
  return snap.docs.map((d) => d.data() as DailyAnalytics);
}

// ─── Discount codes (stores/{storeId}/discountCodes) ─────────────────────────

export async function getDiscountCodes(storeId: string): Promise<DiscountCode[]> {
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'discountCodes'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as DiscountCode));
}

export async function getActiveDiscountCodes(storeId: string): Promise<DiscountCode[]> {
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'discountCodes'), where('isActive', '==', true))
  );
  const now = new Date();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as DiscountCode))
    .filter((c) => !c.expiresAt || c.expiresAt.toDate() > now)
    .filter((c) => c.maxUses === undefined || c.usedCount < c.maxUses);
}

export async function createDiscountCode(
  storeId: string,
  data: Omit<DiscountCode, 'id' | 'storeId' | 'usedCount' | 'createdAt'>,
): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'discountCodes'), {
    ...clean(data),
    code: data.code.trim().toUpperCase(),
    storeId,
    usedCount: 0,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateDiscountCode(
  storeId: string, codeId: string, data: Partial<DiscountCode>,
) {
  await updateDoc(doc(db, 'stores', storeId, 'discountCodes', codeId), data);
}

export async function deleteDiscountCode(storeId: string, codeId: string) {
  await deleteDoc(doc(db, 'stores', storeId, 'discountCodes', codeId));
}

export async function validateDiscountCode(
  storeId: string,
  code: string,
  subtotal: number,
): Promise<{ id: string; code: string; type: 'percentage' | 'fixed'; value: number; amount: number }> {
  const normalized = code.trim().toUpperCase();
  const snap = await getDocs(
    query(collection(db, 'stores', storeId, 'discountCodes'), where('code', '==', normalized))
  );
  if (snap.empty) throw new Error('Invalid discount code');

  const d = { id: snap.docs[0].id, ...snap.docs[0].data() } as DiscountCode;

  if (!d.isActive) throw new Error('This code is no longer active');
  if (d.expiresAt && d.expiresAt.toDate() < new Date()) throw new Error('This code has expired');
  if (d.maxUses !== undefined && d.usedCount >= d.maxUses) throw new Error('This code has reached its usage limit');
  if (d.minOrderAmount && subtotal < d.minOrderAmount) {
    throw new Error(`Minimum order of ${formatCurrency(d.minOrderAmount)} required for this code`);
  }

  const amount = d.type === 'percentage'
    ? Math.round((subtotal * d.value) / 100)
    : Math.min(d.value, subtotal);

  return { id: d.id, code: d.code, type: d.type, value: d.value, amount };
}

export async function incrementDiscountCodeUsage(storeId: string, codeId: string) {
  await updateDoc(doc(db, 'stores', storeId, 'discountCodes', codeId), { usedCount: increment(1) });
}

// ─── Referrals ────────────────────────────────────────────────────────────────

const REFERRAL_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O/0/I/1

function makeReferralCode(): string {
  return Array.from({ length: 8 }, () =>
    REFERRAL_CHARS[Math.floor(Math.random() * REFERRAL_CHARS.length)]
  ).join('');
}

export async function ensureReferralCode(uid: string): Promise<string> {
  const vendorRef = doc(db, 'vendors', uid);
  const snap = await getDoc(vendorRef);
  if (snap.exists() && snap.data().referralCode) {
    return snap.data().referralCode as string;
  }
  // 32^8 ≈ 1.1 trillion combinations — collision probability negligible without a uniqueness check
  const code = makeReferralCode();
  await updateDoc(vendorRef, { referralCode: code });
  return code;
}

export async function getVendorByReferralCode(code: string): Promise<UserProfile | null> {
  const q = query(collection(db, 'vendors'), where('referralCode', '==', code.toUpperCase().trim()), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { uid: snap.docs[0].id, ...snap.docs[0].data() } as UserProfile;
}

export async function getReferralsByVendor(vendorId: string): Promise<Referral[]> {
  const snap = await getDocs(
    query(collection(db, 'referrals'), where('referrerId', '==', vendorId), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Referral));
}

// Called client-side by the admin subscriptions page when approving a bank-transfer plan upgrade.
// For Paystack upgrades this is handled server-side in the verify-plan API route.
export async function creditReferralForPlan(
  referredVendorId: string,
  referredStoreName: string,
  planId: string,
  planAmount: number
): Promise<void> {
  const vendorSnap = await getDoc(doc(db, 'vendors', referredVendorId));
  if (!vendorSnap.exists()) return;
  const referredById = vendorSnap.data().referredById as string | undefined;
  if (!referredById) return;

  const commission = Math.round(planAmount * 0.15);
  await updateDoc(doc(db, 'vendors', referredById), { referralBalance: increment(commission) });
  await addDoc(collection(db, 'referrals'), {
    referrerId: referredById,
    referredVendorId,
    referredStoreName,
    planId,
    planAmount,
    commission,
    createdAt: serverTimestamp(),
  });
}

export async function createReferralWithdrawal(
  data: Omit<ReferralWithdrawal, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'referralWithdrawals'), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getReferralWithdrawals(): Promise<ReferralWithdrawal[]> {
  const snap = await getDocs(
    query(collection(db, 'referralWithdrawals'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReferralWithdrawal));
}

export async function getReferralWithdrawalsByVendor(vendorId: string): Promise<ReferralWithdrawal[]> {
  const snap = await getDocs(
    query(
      collection(db, 'referralWithdrawals'),
      where('vendorId', '==', vendorId),
      orderBy('createdAt', 'desc')
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReferralWithdrawal));
}

export async function updateReferralWithdrawal(
  id: string,
  data: Partial<Omit<ReferralWithdrawal, 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(doc(db, 'referralWithdrawals', id), { ...clean(data), updatedAt: serverTimestamp() });
}

// Deduct referral balance for a vendor (called after server confirms plan redemption).
export async function deductReferralBalance(vendorId: string, amount: number): Promise<void> {
  await updateDoc(doc(db, 'vendors', vendorId), { referralBalance: increment(-amount) });
}

// ─── Influencer Partner Programme ─────────────────────────────────────────────

const DEFAULT_INFLUENCER_SETTINGS: InfluencerSettings = {
  commissionRate: 0.30,
  holdPeriodDays: 14,
};

export async function getInfluencerSettings(): Promise<InfluencerSettings> {
  const snap = await getDoc(doc(db, 'platformConfig', 'influencerSettings'));
  if (!snap.exists()) return DEFAULT_INFLUENCER_SETTINGS;
  return { ...DEFAULT_INFLUENCER_SETTINGS, ...snap.data() } as InfluencerSettings;
}

export async function saveInfluencerSettings(data: InfluencerSettings): Promise<void> {
  await setDoc(doc(db, 'platformConfig', 'influencerSettings'), data, { merge: true });
}

export async function getAllInfluencers(): Promise<Influencer[]> {
  const snap = await getDocs(query(collection(db, 'influencers'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Influencer));
}

export async function getInfluencer(id: string): Promise<Influencer | null> {
  const snap = await getDoc(doc(db, 'influencers', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Influencer) : null;
}

async function isInfluencerCodeTaken(code: string): Promise<boolean> {
  const [infSnap, vendSnap] = await Promise.all([
    getDocs(query(collection(db, 'influencers'), where('referralCode', '==', code), limit(1))),
    getDocs(query(collection(db, 'vendors'),     where('referralCode', '==', code), limit(1))),
  ]);
  return !infSnap.empty || !vendSnap.empty;
}

async function generateUniqueInfluencerCode(): Promise<string> {
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = Array.from({ length: 8 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('');
    if (!(await isInfluencerCodeTaken(code))) return code;
  }
  throw new Error('Could not generate a unique influencer code. Please try again.');
}

export async function createInfluencer(
  data: Omit<Influencer, 'id' | 'referralCode' | 'createdAt' | 'updatedAt'>
): Promise<Influencer> {
  const referralCode = await generateUniqueInfluencerCode();
  const ref = await addDoc(collection(db, 'influencers'), {
    ...data,
    referralCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, ...data, referralCode, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
}

export async function updateInfluencer(
  id: string,
  data: Partial<Omit<Influencer, 'id' | 'referralCode' | 'createdAt'>>
): Promise<void> {
  await updateDoc(doc(db, 'influencers', id), { ...clean(data), updatedAt: serverTimestamp() });
}

export async function getAllInfluencerCommissions(): Promise<InfluencerCommission[]> {
  const snap = await getDocs(query(collection(db, 'influencerCommissions'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as InfluencerCommission));
}

export async function getInfluencerCommissionsByInfluencer(influencerId: string): Promise<InfluencerCommission[]> {
  const snap = await getDocs(
    query(collection(db, 'influencerCommissions'), where('influencerId', '==', influencerId), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as InfluencerCommission));
}

export async function updateInfluencerCommission(
  id: string,
  data: Partial<Omit<InfluencerCommission, 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(doc(db, 'influencerCommissions', id), { ...data, updatedAt: serverTimestamp() });
}

// Auto-confirm commissions whose hold period has elapsed (no refund → confirmed).
// Called lazily when admin views the commissions list.
export async function autoConfirmElapsedCommissions(): Promise<number> {
  const snap = await getDocs(
    query(collection(db, 'influencerCommissions'), where('status', '==', 'pending'))
  );
  const now = new Date();
  const toConfirm = snap.docs.filter((d) => {
    const holdUntil = (d.data().holdUntil as Timestamp).toDate();
    return holdUntil <= now;
  });
  await Promise.all(
    toConfirm.map((d) =>
      updateDoc(d.ref, { status: 'confirmed', confirmedAt: serverTimestamp(), updatedAt: serverTimestamp() })
    )
  );
  return toConfirm.length;
}

// Called from the influencer self-registration page after Firebase Auth account creation.
// Stores the full influencer profile at influencers/{uid} (keyed by Auth UID).
// The code is generated locally — 32^8 ≈ 1.1 trillion combinations makes collision negligible,
// and the collection-level query needed for uniqueness checking is not permitted from the client.
export async function createInfluencerAccount(uid: string, email: string, name: string, phone?: string): Promise<string> {
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const referralCode = Array.from({ length: 8 }, () =>
    CHARS[Math.floor(Math.random() * CHARS.length)]
  ).join('');
  await setDoc(doc(db, 'influencers', uid), {
    uid,
    email,
    name,
    displayName: name,
    ...(phone ? { phone } : {}),
    referralCode,
    status: 'active',
    role: 'influencer',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return referralCode;
}

// Credit an influencer commission after a confirmed plan payment.
// discountAmount = 0 for bank transfers (promos not supported there).
export async function creditInfluencerCommissionForPlan(
  vendorId: string,
  vendorEmail: string,
  storeName: string,
  planId: string,
  planListPrice: number,
  discountAmount: number,
  subscriptionRequestId?: string,
): Promise<void> {
  const vendorSnap = await getDoc(doc(db, 'vendors', vendorId));
  if (!vendorSnap.exists()) return;
  const influencerReferredById = vendorSnap.data().influencerReferredById as string | undefined;
  if (!influencerReferredById) return;

  const [influencerSnap, settingsSnap] = await Promise.all([
    getDoc(doc(db, 'influencers', influencerReferredById)),
    getDoc(doc(db, 'platformConfig', 'influencerSettings')),
  ]);
  if (!influencerSnap.exists() || influencerSnap.data().status !== 'active') return;

  const settings: InfluencerSettings = settingsSnap.exists()
    ? { ...DEFAULT_INFLUENCER_SETTINGS, ...settingsSnap.data() }
    : DEFAULT_INFLUENCER_SETTINGS;

  const netAmountPaid = planListPrice - discountAmount;
  const commissionAmount = Math.round(netAmountPaid * settings.commissionRate * 100) / 100;

  const holdUntil = new Date();
  holdUntil.setDate(holdUntil.getDate() + settings.holdPeriodDays);

  await addDoc(collection(db, 'influencerCommissions'), {
    influencerId:         influencerReferredById,
    influencerEmail:      influencerSnap.data().email,
    vendorId,
    vendorEmail,
    storeName,
    ...(subscriptionRequestId ? { subscriptionRequestId } : {}),
    planId,
    planListPrice,
    discountAmount,
    netAmountPaid,
    commissionRate:   settings.commissionRate,
    commissionAmount,
    status:           'pending' as InfluencerCommissionStatus,
    holdUntil:        Timestamp.fromDate(holdUntil),
    createdAt:        serverTimestamp(),
    updatedAt:        serverTimestamp(),
  });
}

// ─── Contact Messages ─────────────────────────────────────────────────────────

export async function saveContactMessage(data: Omit<ContactMessage, 'id' | 'createdAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'contactMessages'), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getContactMessages(): Promise<ContactMessage[]> {
  const snap = await getDocs(
    query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ContactMessage));
}

export async function markContactMessageRead(id: string): Promise<void> {
  await updateDoc(doc(db, 'contactMessages', id), { status: 'read' });
}

// ─── Email Templates ──────────────────────────────────────────────────────────

export async function getEmailTemplates(): Promise<EmailTemplate[]> {
  const snap = await getDocs(query(collection(db, 'emailTemplates'), orderBy('sortOrder', 'asc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as EmailTemplate));
}

export async function updateEmailTemplate(
  id: string,
  data: Partial<Pick<EmailTemplate, 'name' | 'segment' | 'subject' | 'body'>>
): Promise<void> {
  await updateDoc(doc(db, 'emailTemplates', id), { ...data, updatedAt: serverTimestamp() });
}

export async function createEmailTemplate(
  data: Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'emailTemplates'), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteEmailTemplate(id: string): Promise<void> {
  await deleteDoc(doc(db, 'emailTemplates', id));
}

export async function seedEmailTemplates(
  templates: Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'>[]
): Promise<void> {
  const batch = writeBatch(db);
  templates.forEach((t) => {
    const ref = doc(collection(db, 'emailTemplates'));
    batch.set(ref, { ...t, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  });
  await batch.commit();
}

// ─── Broadcast Logs ───────────────────────────────────────────────────────────

export async function getBroadcastLogs(): Promise<BroadcastLog[]> {
  const snap = await getDocs(
    query(collection(db, 'broadcastLogs'), orderBy('sentAt', 'desc'), limit(100))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as BroadcastLog));
}

// ─── Store enrichment helpers (for segment filtering) ─────────────────────────

export async function storeHasProducts(storeId: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'products'), limit(1)));
  return !snap.empty;
}

export async function storeHasCategories(storeId: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'categories'), limit(1)));
  return !snap.empty;
}

// ─── Help Articles ────────────────────────────────────────────────────────────

export async function getHelpArticles(publishedOnly = true): Promise<HelpArticle[]> {
  const q = publishedOnly
    ? query(collection(db, 'helpArticles'), where('isPublished', '==', true), orderBy('order', 'asc'))
    : query(collection(db, 'helpArticles'), orderBy('order', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as HelpArticle));
}

export async function createHelpArticle(data: Omit<HelpArticle, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'helpArticles'), {
    ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateHelpArticle(id: string, data: Partial<Omit<HelpArticle, 'id' | 'createdAt'>>): Promise<void> {
  await updateDoc(doc(db, 'helpArticles', id), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteHelpArticle(id: string): Promise<void> {
  await deleteDoc(doc(db, 'helpArticles', id));
}

// ─── Fashion Designer ─────────────────────────────────────────────────────────

export async function getFashionCategories(storeId: string): Promise<FashionCategory[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'fashionCategories'), orderBy('name')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as FashionCategory));
}
export async function createFashionCategory(storeId: string, name: string): Promise<string> {
  const r = await addDoc(collection(db, 'stores', storeId, 'fashionCategories'), { name, storeId, createdAt: serverTimestamp() });
  return r.id;
}
export async function updateFashionCategory(storeId: string, categoryId: string, name: string): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'fashionCategories', categoryId), { name });
}
export async function deleteFashionCategory(storeId: string, categoryId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'fashionCategories', categoryId));
}

export async function getFashionStyles(storeId: string): Promise<FashionStyle[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'fashionStyles'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as FashionStyle));
}

export async function createFashionStyle(storeId: string, data: Omit<FashionStyle, 'id' | 'storeId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'fashionStyles'), {
    ...data, storeId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateFashionStyle(storeId: string, styleId: string, data: Partial<Omit<FashionStyle, 'id' | 'storeId' | 'createdAt'>>): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'fashionStyles', styleId), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteFashionStyle(storeId: string, styleId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'fashionStyles', styleId));
}

export async function getFashionStyleById(storeId: string, styleId: string): Promise<FashionStyle | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'fashionStyles', styleId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as FashionStyle;
}

export async function getMeasurementTemplate(storeId: string): Promise<MeasurementTemplate | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'fashionConfig', 'template'));
  if (!snap.exists()) return null;
  return snap.data() as MeasurementTemplate;
}

export async function saveMeasurementTemplate(storeId: string, data: Omit<MeasurementTemplate, 'storeId' | 'updatedAt'>): Promise<void> {
  await setDoc(doc(db, 'stores', storeId, 'fashionConfig', 'template'), {
    ...data, storeId, updatedAt: serverTimestamp(),
  });
}

export async function getFashionMeasurementTemplates(storeId: string): Promise<FashionMeasurementTemplate[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'fashionMeasurementTemplates'), orderBy('createdAt', 'asc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as FashionMeasurementTemplate));
}

export async function getFashionMeasurementTemplateById(storeId: string, templateId: string): Promise<FashionMeasurementTemplate | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'fashionMeasurementTemplates', templateId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as FashionMeasurementTemplate;
}

export async function createFashionMeasurementTemplate(storeId: string, data: Pick<FashionMeasurementTemplate, 'name' | 'fields' | 'fabrics' | 'depositPercent'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'fashionMeasurementTemplates'), {
    ...data, storeId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateFashionMeasurementTemplate(storeId: string, templateId: string, data: Partial<Pick<FashionMeasurementTemplate, 'name' | 'fields' | 'fabrics' | 'depositPercent'>>): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'fashionMeasurementTemplates', templateId), {
    ...data, updatedAt: serverTimestamp(),
  });
}

export async function deleteFashionMeasurementTemplate(storeId: string, templateId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'fashionMeasurementTemplates', templateId));
}

export async function getCustomOrders(storeId: string): Promise<CustomOrder[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'customOrders'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CustomOrder));
}

export async function placeCustomOrder(storeId: string, data: Omit<CustomOrder, 'id' | 'storeId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'customOrders'), {
    ...data, storeId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateCustomOrderStatus(storeId: string, orderId: string, status: CustomOrderStatus, designerNote?: string): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'customOrders', orderId), {
    status,
    ...(designerNote !== undefined ? { designerNote } : {}),
    updatedAt: serverTimestamp(),
  });
}

// ─── Salon ────────────────────────────────────────────────────────────────────

export async function getSalonServices(storeId: string): Promise<SalonService[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'salonServices'), orderBy('category', 'asc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SalonService));
}

export async function createSalonService(storeId: string, data: Omit<SalonService, 'id' | 'storeId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'salonServices'), {
    ...data, storeId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateSalonService(storeId: string, serviceId: string, data: Partial<Omit<SalonService, 'id' | 'storeId' | 'createdAt'>>): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'salonServices', serviceId), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteSalonService(storeId: string, serviceId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'salonServices', serviceId));
}

export async function getSalonAvailability(storeId: string): Promise<SalonAvailability | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'salonConfig', 'availability'));
  if (!snap.exists()) return null;
  return snap.data() as SalonAvailability;
}

export async function saveSalonAvailability(storeId: string, data: Omit<SalonAvailability, 'storeId' | 'updatedAt'>): Promise<void> {
  await setDoc(doc(db, 'stores', storeId, 'salonConfig', 'availability'), {
    ...data, storeId, updatedAt: serverTimestamp(),
  });
}

export async function getBlockedSlots(storeId: string): Promise<BlockedSlot[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'blockedSlots'), orderBy('date', 'asc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as BlockedSlot));
}

export async function addBlockedSlot(storeId: string, data: Omit<BlockedSlot, 'id' | 'storeId' | 'createdAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'blockedSlots'), {
    ...data, storeId, createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteBlockedSlot(storeId: string, slotId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'blockedSlots', slotId));
}

export async function getAppointments(storeId: string, date?: string): Promise<Appointment[]> {
  const base = collection(db, 'stores', storeId, 'appointments');
  const q = date
    ? query(base, where('date', '==', date), orderBy('startTime', 'asc'))
    : query(base, orderBy('date', 'asc'), orderBy('startTime', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Appointment));
}

export async function bookAppointment(storeId: string, data: Omit<Appointment, 'id' | 'storeId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'stores', storeId, 'appointments'), {
    ...data, storeId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateAppointmentStatus(storeId: string, appointmentId: string, status: AppointmentStatus): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'appointments', appointmentId), {
    status, updatedAt: serverTimestamp(),
  });
}

export async function getSalonServiceById(storeId: string, serviceId: string): Promise<SalonService | null> {
  const snap = await getDoc(doc(db, 'stores', storeId, 'salonServices', serviceId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as SalonService;
}

export async function getSalonCategories(storeId: string): Promise<SalonCategory[]> {
  const snap = await getDocs(query(collection(db, 'stores', storeId, 'salonCategories'), orderBy('name')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SalonCategory));
}

export async function createSalonCategory(storeId: string, name: string): Promise<string> {
  const r = await addDoc(collection(db, 'stores', storeId, 'salonCategories'), { name, createdAt: serverTimestamp() });
  return r.id;
}

export async function updateSalonCategory(storeId: string, categoryId: string, name: string): Promise<void> {
  await updateDoc(doc(db, 'stores', storeId, 'salonCategories', categoryId), { name });
}

export async function deleteSalonCategory(storeId: string, categoryId: string): Promise<void> {
  await deleteDoc(doc(db, 'stores', storeId, 'salonCategories', categoryId));
}

export async function getAppointmentsByCustomer(storeId: string, customerEmail: string): Promise<Appointment[]> {
  const snap = await getDocs(
    query(
      collection(db, 'stores', storeId, 'appointments'),
      where('customerEmail', '==', customerEmail),
      orderBy('date', 'desc'),
      orderBy('startTime', 'desc')
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Appointment));
}
