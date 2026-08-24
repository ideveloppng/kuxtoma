import { NextRequest, NextResponse } from 'next/server';
import { verifyInternalSecret } from '@/lib/api-auth';
import { getAdminDb } from '../../../../../config/firebase-admin';

/**
 * Server-to-server vendor analytics feed, built for OfficeOS's Vendor page.
 * Gated by a dedicated secret (not INTERNAL_API_SECRET) so OfficeOS's
 * credential can be rotated independently of Kuxtoma's other internal callers.
 *
 * Only returns vendors with an *approved* store — self-service account
 * deletion isn't implemented yet (src/app/vendor/settings/page.tsx), so
 * every signup's `vendors/{uid}` doc lives forever and isn't a signal of
 * who's actually active. `store.status === 'approved'` is the same
 * definition the admin dashboard already uses (src/app/admin/analytics/page.tsx).
 */
export async function GET(req: NextRequest) {
  if (!verifyInternalSecret(req, 'OFFICEOS_API_SECRET')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getAdminDb();

  const approvedStoresSnap = await db.collection('stores').where('status', '==', 'approved').limit(500).get();
  const approvedStores: (FirebaseFirestore.DocumentData & { id: string })[] = approvedStoresSnap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  const vendorDocs = await Promise.all(
    approvedStores.map((store) => db.collection('vendors').doc(store.vendorId).get())
  );

  const toIso = (value: unknown): string | null =>
    value && typeof value === 'object' && 'toDate' in value
      ? (value as FirebaseFirestore.Timestamp).toDate().toISOString()
      : null;

  const vendors = approvedStores.map((store, i) => {
    const vendor = vendorDocs[i].exists ? vendorDocs[i].data()! : {};

    return {
      uid: store.vendorId,
      displayName: vendor.displayName ?? '',
      email: vendor.email ?? store.vendorEmail ?? '',
      referralCode: vendor.referralCode ?? null,
      signupDate: toIso(vendor.createdAt),
      store: {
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
      },
    };
  });

  return NextResponse.json({
    summary: {
      totalActiveVendors: vendors.length,
      planActive: vendors.filter((v) => v.store.planStatus === 'active').length,
      planOverdue: vendors.filter((v) => v.store.planStatus === 'overdue').length,
      planCancelled: vendors.filter((v) => v.store.planStatus === 'cancelled').length,
    },
    vendors,
  });
}
