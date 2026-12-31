'use client';

import { IconOrders, IconStar, IconTrendingUp } from '../../../components/vendor/icons';
import Stats from '../../../components/dash/Stats';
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

  const scores = tab === 'products' ? filteredReviews.map((r) => r.rating) : ratedOrders.map((o) => o.customerRating!.score);

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-4 w-full">
      <div>
        <h1 className="kd-title">Reviews & Ratings</h1>
      </div>

      {/* Summary stats */}
      <Stats items={[
          { label: store?.storeType === 'restaurant' ? 'Dish Reviews' : 'Product Reviews',  value: productReviews.length, icon: <IconStar size={19} />, tone: 'violet' },
          { label: store?.storeType === 'restaurant' ? 'Avg Dish Rating' : 'Avg Product Rating', value: avgProductRating > 0 ? avgProductRating.toFixed(1) + ' ★' : '—', icon: <IconTrendingUp size={19} />, tone: 'amber' },
          { label: 'Order Ratings',    value: ratedOrders.length, icon: <IconOrders size={19} />, tone: 'blue' },
          { label: 'Avg Order Rating', value: avgOrderRating > 0 ? avgOrderRating.toFixed(1) + ' ★' : '—', icon: <IconTrendingUp size={19} />, tone: 'green' },
        ]} />

      {/* Tabs */}
      <div className="kd-tabrow flex border-b border-hairline">
        {(['products', 'orders'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-5 py-3 text-[0.8125rem] font-medium transition-colors ${
              tab === t ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t === 'products' ? `${store?.storeType === 'restaurant' ? 'Dish' : 'Product'} Reviews (${productReviews.length})` : `Order Ratings (${ratedOrders.length})`}
          </button>
        ))}
      </div>

      <div className="kd-two">
      {/* ── Product reviews ──────────────────────────────────────────────────── */}
      {tab === 'products' && (
        <div className="space-y-4">
          {productNames.length > 1 && (
            <select
              value={filterProduct}
              onChange={(e) => setFilterProduct(e.target.value)}
              className="rounded-ui border border-hairline bg-page px-3 py-2.5 text-[0.8125rem] font-medium text-muted focus:border-ink focus:outline-none"
            >
              <option value="">{store?.storeType === 'restaurant' ? 'All Items' : 'All Products'}</option>
              {productNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}

          {filteredReviews.length === 0 ? (
            <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center text-sm text-muted">
              No product reviews yet.
            </div>
          ) : (
            <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
              {filteredReviews.map((r) => (
                <div key={r.id} className="kd-said"><i>{r.customerName.slice(0, 1)}</i><div>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="field-label mb-0.5">{r.productName}</p>
                      <div className="flex items-center gap-2">
                        <StarRating rating={r.rating} size="sm" />
                        <p className="text-sm font-medium text-ink">{r.customerName}</p>
                      </div>
                    </div>
                    <p className="flex-shrink-0 text-[0.75rem] text-muted">{formatDate(r.createdAt)}</p>
                  </div>
                  {r.comment && <p className="text-sm text-ink leading-relaxed">{r.comment}</p>}
                </div></div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Order ratings ─────────────────────────────────────────────────────── */}
      {tab === 'orders' && (
        <div>
          {ratedOrders.length === 0 ? (
            <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center text-sm text-muted">
              No order ratings yet.
            </div>
          ) : (
            <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
              {ratedOrders.map((o) => (
                <div key={o.id} className="kd-said"><i>{o.customerName.slice(0, 1)}</i><div>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <p className="field-label mb-0.5">
                        Order #{o.id.slice(0, 12)}
                      </p>
                      <div className="flex items-center gap-2">
                        <StarRating rating={o.customerRating!.score} size="sm" />
                        <p className="text-sm font-medium text-ink">{o.customerName}</p>
                      </div>
                    </div>
                    <p className="flex-shrink-0 text-[0.75rem] text-muted">
                      {formatDate(o.customerRating!.ratedAt)}
                    </p>
                  </div>
                  {o.customerRating!.comment && (
                    <p className="text-sm text-muted leading-relaxed">{o.customerRating!.comment}</p>
                  )}
                </div></div>
              ))}
            </div>
          )}
        </div>
      )}
        <section className="kd-card">
          <div className="kd-card-head"><h2>How people scored</h2></div>
          <ul className="kd-scores">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = scores.filter((s) => Math.round(s) === n).length;
              return (
                <li key={n}>
                  <span>{n} ★</span>
                  <i><i style={{ width: `${scores.length ? (count / scores.length) * 100 : 0}%` }} /></i>
                  <b>{count}</b>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
