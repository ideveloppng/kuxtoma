import { NextRequest, NextResponse } from 'next/server';
import { verifyInternalSecret } from '@/lib/api-auth';
import { getAdminDb } from '../../../../../../config/firebase-admin';

/**
 * Full vendor + store + analytics detail for one vendor, built for
 * OfficeOS's Kuxtoma Live vendor detail view. Same auth as the list
 * endpoint (../route.ts). Fields are whitelisted explicitly rather than
 * spreading the raw store doc, so nothing private leaves this server. Secret
 * keys live in stores/{storeId}/private/payment, but an old store doc may
 * still hold one until scripts/move-payment-keys.mjs has been run.
 */
const COMPLETED_STATUSES = new Set(['paid', 'processing', 'ready', 'shipped', 'delivered']);

export async function GET(req: NextRequest, { params }: { params: { uid: string } }) {
  if (!verifyInternalSecret(req, 'OFFICEOS_API_SECRET')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getAdminDb();
  const { uid } = params;

  const [vendorSnap, storeQuerySnap] = await Promise.all([
    db.collection('vendors').doc(uid).get(),
    db.collection('stores').where('vendorId', '==', uid).limit(1).get(),
  ]);

  if (storeQuerySnap.empty) {
    return NextResponse.json({ error: 'Vendor has no store' }, { status: 404 });
  }

  const storeDoc = storeQuerySnap.docs[0];
  const store = storeDoc.data();
  const storeId = storeDoc.id;
  const vendor = vendorSnap.exists ? vendorSnap.data()! : {};

  const toIso = (value: unknown): string | null =>
    value && typeof value === 'object' && 'toDate' in value
      ? (value as FirebaseFirestore.Timestamp).toDate().toISOString()
      : null;

  const [ordersSnap, productsSnap, analyticsSnap] = await Promise.all([
    db.collection('stores').doc(storeId).collection('orders').orderBy('createdAt', 'desc').limit(500).get(),
    db.collection('stores').doc(storeId).collection('products').get(),
    db.collection('stores').doc(storeId).collection('analytics').orderBy('date', 'desc').limit(30).get(),
  ]);

  const orders = ordersSnap.docs.map((d) => d.data());
  const products = productsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const analyticsDays = analyticsSnap.docs.map((d) => d.data());

  const orderStatusBreakdown: Record<string, number> = {
    pending_payment: 0,
    paid: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  let totalRevenue = 0;
  let completedOrders = 0;
  const unitsSoldByProduct = new Map<string, { name: string; units: number }>();

  for (const order of orders) {
    const status = String(order.status ?? '');
    if (status in orderStatusBreakdown) orderStatusBreakdown[status]++;

    if (COMPLETED_STATUSES.has(status)) {
      completedOrders++;
      totalRevenue += Number(order.total) || 0;

      for (const item of order.items ?? []) {
        const existing = unitsSoldByProduct.get(item.productId) ?? { name: item.productName, units: 0 };
        existing.units += Number(item.quantity) || 0;
        unitsSoldByProduct.set(item.productId, existing);
      }
    }
  }

  const topProducts = Array.from(unitsSoldByProduct.entries())
    .map(([productId, v]) => ({ productId, name: v.name, unitsSold: v.units }))
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 5);

  const storeViews30d = analyticsDays.reduce((sum, d) => sum + (Number(d.storeViews) || 0), 0);

  return NextResponse.json({
    vendor: {
      uid,
      displayName: vendor.displayName ?? '',
      email: vendor.email ?? '',
      phone: vendor.phone ?? null,
      referralCode: vendor.referralCode ?? null,
      referralBalance: vendor.referralBalance ?? 0,
      signupDate: toIso(vendor.createdAt),
      emailVerified: vendor.emailVerified ?? false,
    },
    store: {
      id: storeId,
      name: store.name ?? '',
      slug: store.slug ?? null,
      description: store.description ?? null,
      category: store.category ?? null,
      storeType: store.storeType ?? null,
      logoUrl: store.logoUrl ?? null,
      bannerUrl: store.bannerUrl ?? null,
      contactEmail: store.contactEmail ?? null,
      contactPhone: store.contactPhone ?? null,
      whatsappNumber: store.whatsappNumber ?? null,
      address: store.address ?? null,
      status: store.status ?? null,
      plan: store.plan ?? null,
      planStatus: store.planStatus ?? null,
      enableOnlinePayments: store.enableOnlinePayments ?? false,
      enableBankTransfer: store.enableBankTransfer ?? false,
      bankName: store.bankName ?? null,
      bankAccountName: store.bankAccountName ?? null,
      bankAccountNumber: store.bankAccountNumber ?? null,
      deliveryZones: store.deliveryZones ?? [],
      defaultDeliveryFee: store.defaultDeliveryFee ?? null,
      freeDeliveryAbove: store.freeDeliveryAbove ?? null,
      socialLinks: store.socialLinks ?? null,
      subdomain: store.subdomain ?? null,
      customDomain: store.customDomain ?? null,
      customDomainStatus: store.customDomainStatus ?? null,
      createdAt: toIso(store.createdAt),
      updatedAt: toIso(store.updatedAt),
      // Intentionally excluded: stripeSecretKey, paystackSecretKey, stripePublicKey, paystackPublicKey.
    },
    analytics: {
      totalOrders: orders.length,
      completedOrders,
      totalRevenue,
      orderStatusBreakdown,
      totalProducts: products.length,
      inStockProducts: products.filter((p) => (Number((p as { stock?: number }).stock) || 0) > 0).length,
      storeViews30d,
      topProducts,
    },
  });
}
