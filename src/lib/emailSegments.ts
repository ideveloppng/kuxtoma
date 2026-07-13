import type { Store } from './types';

export const SEGMENT_KEYS = [
  'all',
  'no_setup',
  'pending_approval',
  'approved_no_products',
  'has_products_no_categories',
  'no_payment',
  'no_delivery',
  'no_custom_url',
  'inactive_7days',
  'individual',
] as const;

export type SegmentKey = typeof SEGMENT_KEYS[number];

export const SEGMENT_LABELS: Record<SegmentKey, string> = {
  all:                        'All Vendors',
  no_setup:                   'No Setup (no products, payment, or delivery)',
  pending_approval:           'Pending Approval',
  approved_no_products:       'Approved, No Products',
  has_products_no_categories: 'Has Products, No Categories',
  no_payment:                 'No Payment Details',
  no_delivery:                'No Delivery Setup',
  no_custom_url:              'No Custom URL',
  inactive_7days:             'Inactive 7+ Days (setup incomplete)',
  individual:                 'Select Individually',
};

// Which segments need product/category data loaded before filtering
export const SEGMENT_NEEDS_META = new Set<SegmentKey>([
  'no_setup',
  'approved_no_products',
  'has_products_no_categories',
]);

export interface StoreMeta {
  hasProducts:    boolean;
  hasCategories:  boolean;
}

export function hasPayment(store: Store): boolean {
  return !!(store.bankAccountNumber || store.paystackSubaccountCode || store.stripePublicKey);
}

export function hasDelivery(store: Store): boolean {
  return !!(store.deliveryZones?.length || store.defaultDeliveryFee !== undefined);
}

export function hasCustomUrl(store: Store): boolean {
  return !!store.subdomain;
}

// Filters approved stores by segment. Pass meta map for product/category-dependent segments.
export function filterBySegment(
  stores: Store[],
  segment: SegmentKey,
  meta: Map<string, StoreMeta>,
): Store[] {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  switch (segment) {
    case 'all':
      return stores;

    case 'pending_approval':
      return stores.filter((s) => s.status === 'pending');

    case 'no_payment':
      return stores.filter((s) => !hasPayment(s));

    case 'no_delivery':
      return stores.filter((s) => !hasDelivery(s));

    case 'no_custom_url':
      return stores.filter((s) => !hasCustomUrl(s));

    case 'inactive_7days': {
      // Approximation: store not updated in 7+ days and setup is incomplete
      return stores.filter((s) => {
        const updatedAt = s.updatedAt?.toDate?.() ?? new Date(0);
        return updatedAt < sevenDaysAgo && (!hasPayment(s) || !hasDelivery(s));
      });
    }

    case 'no_setup': {
      const approved = stores.filter((s) => s.status === 'approved');
      return approved.filter((s) => {
        const m = meta.get(s.id);
        if (!m) return false;
        return !m.hasProducts && !hasPayment(s) && !hasDelivery(s);
      });
    }

    case 'approved_no_products': {
      return stores
        .filter((s) => s.status === 'approved')
        .filter((s) => {
          const m = meta.get(s.id);
          return m ? !m.hasProducts : false;
        });
    }

    case 'has_products_no_categories': {
      return stores.filter((s) => {
        const m = meta.get(s.id);
        return m ? m.hasProducts && !m.hasCategories : false;
      });
    }

    case 'individual':
      return stores; // caller filters by selectedIds

    default:
      return stores;
  }
}
