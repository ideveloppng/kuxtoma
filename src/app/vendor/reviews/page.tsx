'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getStoreProductReviews,
  getAllOrders,
  getOrdersForStore,
} from '../../../lib/firestore';
import { formatDate } from '../../../lib/firestore';
import type { Store, ProductReview, Order } from '../../../lib/types';
import StarRating from '../../../components/StarRating';

type Tab = 'products' | 'orders';

export default function VendorReviewsPage() {
  const { user } = useAuth();
  const [store, setStore]               = useState<Store | null>(null);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [ratedOrders, setRatedOrders]   = useState<Order[]>([]);
  const [loading, setLoading]           = useState(true);
  const [tab, setTab]                   = useState<Tab>('products');
  const [filterProduct, setFilterProduct] = useState('');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        const [revs, orders] = await Promise.all([
          getStoreProductReviews(s.id),
          getOrdersForStore(s.id),
        ]);
        setProductReviews(revs);
        setRatedOrders(orders.filter((o) => !!o.customerRating));
      }
      setLoading(false);
    });
  }, [user]);

  const productNames = Array.from(new Set(productReviews.map((r) => r.productName)));
  const filteredReviews = filterProduct
    ? productReviews.filter((r) => r.productName === filterProduct)
    : productReviews;

  const avgProductRating = productReviews.length
    ? Math.round((productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length) * 10) / 10
    : 0;

  const avgOrderRating = ratedOrders.length
    ? Math.round((ratedOrders.reduce((s, o) => s + (o.customerRating?.score ?? 0), 0) / ratedOrders.length) * 10) / 10
    : 0;

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Reviews & Ratings</h2>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: store?.storeType === 'restaurant' ? 'Dish Reviews' : 'Product Reviews',  value: productReviews.length },
          { label: store?.storeType === 'restaurant' ? 'Avg Dish Rating' : 'Avg Product Rating', value: avgProductRating > 0 ? avgProductRating.toFixed(1) + ' ★' : '—' },
          { label: 'Order Ratings',    value: ratedOrders.length },
          { label: 'Avg Order Rating', value: avgOrderRating > 0 ? avgOrderRating.toFixed(1) + ' ★' : '—' },
        ].map((s) => (
          <div key={s.label} className="border border-[#E5E5E5] bg-white">
            <div className="px-4 py-3 border-b border-[#E5E5E5]">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
            </div>
            <div className="px-4 py-4">
              <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#E5E5E5]">
        {(['products', 'orders'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-3 text-[10px] font-bold uppercase tracking-widest border-b-2 transition-colors -mb-px ${
              tab === t ? 'border-black text-[#0A0A0A]' : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {t === 'products' ? `${store?.storeType === 'restaurant' ? 'Dish' : 'Product'} Reviews (${productReviews.length})` : `Order Ratings (${ratedOrders.length})`}
          </button>
        ))}
      </div>

      {/* ── Product reviews ──────────────────────────────────────────────────── */}
      {tab === 'products' && (
        <div className="space-y-4">
          {productNames.length > 1 && (
            <select
              value={filterProduct}
              onChange={(e) => setFilterProduct(e.target.value)}
              className="border border-[#E5E5E5] px-3 py-2.5 text-[11px] font-bold uppercase tracking-widest bg-white text-[#737373] focus:outline-none focus:border-black"
            >
              <option value="">{store?.storeType === 'restaurant' ? 'All Items' : 'All Products'}</option>
              {productNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}

          {filteredReviews.length === 0 ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">
              No product reviews yet.
            </div>
          ) : (
            <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
              {filteredReviews.map((r) => (
                <div key={r.id} className="px-5 py-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">{r.productName}</p>
                      <div className="flex items-center gap-2">
                        <StarRating rating={r.rating} size="sm" />
                        <p className="text-sm font-bold text-[#0A0A0A]">{r.customerName}</p>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#AAAAAA] flex-shrink-0">{formatDate(r.createdAt)}</p>
                  </div>
                  {r.comment && <p className="text-sm text-[#737373] leading-relaxed">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Order ratings ─────────────────────────────────────────────────────── */}
      {tab === 'orders' && (
        <div>
          {ratedOrders.length === 0 ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">
              No order ratings yet.
            </div>
          ) : (
            <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
              {ratedOrders.map((o) => (
                <div key={o.id} className="px-5 py-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">
                        Order #{o.id.slice(0, 12)}
                      </p>
                      <div className="flex items-center gap-2">
                        <StarRating rating={o.customerRating!.score} size="sm" />
                        <p className="text-sm font-bold text-[#0A0A0A]">{o.customerName}</p>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#AAAAAA] flex-shrink-0">
                      {formatDate(o.customerRating!.ratedAt)}
                    </p>
                  </div>
                  {o.customerRating!.comment && (
                    <p className="text-sm text-[#737373] leading-relaxed">{o.customerRating!.comment}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
