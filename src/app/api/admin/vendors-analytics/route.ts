import { NextRequest, NextResponse } from 'next/server';
import { verifyInternalSecret } from '@/lib/api-auth';
import { getAdminDb } from '../../../../../config/firebase-admin';

/**
 * Server-to-server vendor analytics feed, built for OfficeOS's Vendor page.
 * Gated by a dedicated secret (not INTERNAL_API_SECRET) so OfficeOS's
 * credential can be rotated independently of Kuxtoma's other internal callers.
 */
export async function GET(req: NextRequest) {
  if (!verifyInternalSecret(req, 'OFFICEOS_API_SECRET')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getAdminDb();

  const [vendorsSnap, storesSnap] = await Promise.all([
    db.collection('vendors').limit(1000).get(),
    db.collection('stores').limit(1000).get(),
  ]);

  const storesByVendorId = new Map<string, FirebaseFirestore.DocumentData>();
  for (const doc of storesSnap.docs) {
    storesByVendorId.set(doc.data().vendorId, { id: doc.id, ...doc.data() });
  }

  const toIso = (value: unknown): string | null =>
    value && typeof value === 'object' && 'toDate' in value
      ? (value as FirebaseFirestore.Timestamp).toDate().toISOString()
      : null;

  const vendors = vendorsSnap.docs.map((doc) => {
    const vendor = doc.data();
    const store = storesByVendorId.get(doc.id);

    return {
      uid: doc.id,
      displayName: vendor.displayName ?? '',
      email: vendor.email ?? '',
      referralCode: vendor.referralCode ?? null,
      signupDate: toIso(vendor.createdAt),
      store: store
        ? {
            name: store.name ?? '',
            slug: store.slug ?? null,
            storeType: store.storeType ?? null,
            category: store.category ?? null,
            contactEmail: store.contactEmail ?? null,
            contactPhone: store.contactPhone ?? null,
            address: store.address ?? null,
            status: store.status ?? null,
            plan: store.plan ?? null,
            planStatus: store.planStatus ?? null,
            createdAt: toIso(store.createdAt),
            updatedAt: toIso(store.updatedAt),
          }
        : null,
    };
  });

  const withStore = vendors.filter((v) => v.store !== null);

  return NextResponse.json({
    summary: {
      totalVendors: vendors.length,
      vendorsWithStore: withStore.length,
      activeStores: withStore.filter((v) => v.store?.planStatus === 'active').length,
      overdueStores: withStore.filter((v) => v.store?.planStatus === 'overdue').length,
    },
    vendors,
  });
}
