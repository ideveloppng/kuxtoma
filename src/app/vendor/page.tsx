'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, getProductsForStore, getVendorSubscriptionRequests, getActivePromosForPlan } from '../../lib/firestore';
import type { Store, Order, Product, SubscriptionRequest, PlanPromo } from '../../lib/types';
import Badge, { orderStatusBadge, storeStatusBadge } from '../../components/Badge';
import { formatDate, formatCurrency } from '../../lib/firestore';
import Link from 'next/link';
import Button from '../../components/Button';

const PLAN_ORDER = ['starter', 'growth', 'premium', 'enterprise'];

function PromoBanner({ promo, nextPlan, storeId }: { promo: PlanPromo; nextPlan: string; storeId: string }) {
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied]       = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setDismissed(!!localStorage.getItem(`promo_dismissed_${storeId}_${promo.code}`));
    }
  }, [storeId, promo.code]);

  function dismiss() {
    localStorage.setItem(`promo_dismissed_${storeId}_${promo.code}`, '1');
    setDismissed(true);
  }

  async function copyCode() {
    await navigator.clipboard.writeText(promo.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (dismissed) return null;

  const discount = promo.type === 'percentage'
    ? `${promo.value}% off`
    : `₦${promo.value.toLocaleString()} off`;

  return (
    <div className="border border-accent/30 bg-accent/5 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-widest text-accent mb-0.5">
          Limited Offer — {discount} on {nextPlan.charAt(0).toUpperCase() + nextPlan.slice(1)} plan
        </p>
        <p className="text-sm font-bold text-[#0A0A0A]">
          {promo.description ?? `Upgrade to ${nextPlan.charAt(0).toUpperCase() + nextPlan.slice(1)} and save ${discount}`}
        </p>
        {promo.expiresAt && (
          <p className="text-[11px] text-[#737373] mt-0.5">
            Expires {promo.expiresAt.toDate().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={copyCode}
          className="flex items-center gap-2 border border-accent text-accent px-3 py-2 text-[10px] font-bold uppercase tracking-widest hover:bg-accent hover:text-white transition-colors"
        >
          <span className="font-mono tracking-wider">{promo.code}</span>
          {copied ? (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="9" width="13" height="13" rx="1"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
            </svg>
          )}
        </button>
        <Link
          href="/vendor/plan"
          className="bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors whitespace-nowrap"
        >
          Upgrade Now →
        </Link>
        <button
          onClick={dismiss}
          className="text-[#AAAAAA] hover:text-[#0A0A0A] transition-colors p-1"
          aria-label="Dismiss"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function VendorDashboard() {
  const { user } = useAuth();
  const [store, setStore]       = useState<Store | null>(null);
  const [orders, setOrders]     = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [pendingUpgrade, setPendingUpgrade] = useState<SubscriptionRequest | null>(null);
  const [promo, setPromo]       = useState<PlanPromo | null>(null);
  const [nextPlan, setNextPlan] = useState('');

  useEffect(() => {
    if (!user) return;
    async function load() {
      const s = await getStoreByVendorId(user!.uid);
      setStore(s);
      if (s) {
        const currentIdx = PLAN_ORDER.indexOf(s.plan ?? 'starter');
        const next = PLAN_ORDER[currentIdx + 1];

        const [o, p, reqs, promos] = await Promise.all([
          getOrdersForStore(s.id),
          getProductsForStore(s.id),
          getVendorSubscriptionRequests(user!.uid),
          next ? getActivePromosForPlan(next) : Promise.resolve([]),
        ]);
        setOrders(o);
        setProducts(p);
        setPendingUpgrade(reqs.find((r) => r.status === 'pending') ?? null);
        if (next && promos.length > 0) {
          setPromo(promos[0]);
          setNextPlan(next);
        }
      }
      setLoading(false);
    }
    load();
  }, [user]);

  const revenue = orders
    .filter((o) => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status))
    .reduce((acc, o) => acc + o.total, 0);
  const pendingOrders = orders.filter((o) => o.status === 'pending_payment').length;
  const pendingBankTransfers = orders.filter(
    (o) => o.status === 'pending_payment' && o.paymentMethod === 'bank_transfer'
  ).length;

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {loading ? 'Loading...' : store?.name ?? 'Dashboard'}
          </h2>
        </div>
        {store?.status === 'approved' && (
          <div className="flex items-center gap-3">
            <Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>
            <Link
              href={store.subdomain ? `https://${store.subdomain}.kuxtoma.com` : `/${store.slug}`}
              target="_blank"
              className="flex items-center gap-2 bg-accent text-white px-3 py-2 sm:px-4 sm:py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="hidden sm:inline">
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
              </svg>
              Visit Store
            </Link>
          </div>
        )}
      </div>

      {store?.status === 'suspended' && (
        <div className="border border-red-400 bg-red-50 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-600 mb-1">Store Suspended</p>
          <p className="text-sm text-red-700">
            Your store has been suspended. Contact platform support to resolve this.
          </p>
        </div>
      )}

      {/* Plan banner */}
      {store && (
        <div className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          pendingUpgrade ? 'border border-amber-400 bg-amber-50' : 'border border-[#E5E5E5] bg-white'
        }`}>
          <div className="flex items-center gap-3">
            <div>
              <p className={`text-[9px] font-bold uppercase tracking-widest mb-0.5 ${pendingUpgrade ? 'text-amber-700' : 'text-[#737373]'}`}>
                Current Plan
              </p>
              <p className={`text-sm font-bold capitalize ${pendingUpgrade ? 'text-amber-900' : 'text-[#0A0A0A]'}`}>
                {store.plan ?? 'Starter'}
              </p>
            </div>
            <span className={`px-2 py-1 text-[8px] font-bold uppercase tracking-widest ${
              pendingUpgrade           ? 'bg-amber-200 text-amber-800' :
              store.planStatus === 'overdue'   ? 'bg-amber-100 text-amber-700' :
              store.planStatus === 'cancelled' ? 'bg-red-100 text-red-600' :
              'bg-accent text-white'
            }`}>
              {pendingUpgrade ? 'Pending Approval' : (store.planStatus ?? 'Active')}
            </span>
          </div>
          {pendingUpgrade ? (
            <div className="flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <p className="text-[11px] text-amber-700">
                Upgrade to <span className="font-bold capitalize">{pendingUpgrade.requestedPlan}</span> is awaiting payment confirmation.
              </p>
            </div>
          ) : (store.plan ?? 'starter') !== 'enterprise' && (
            <Link
              href="/vendor/plan"
              className="bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors whitespace-nowrap"
            >
              {(store.plan ?? 'starter') === 'starter' ? 'Upgrade Plan →' : 'Manage Plan →'}
            </Link>
          )}
        </div>
      )}

      {/* Promo banner */}
      {promo && nextPlan && store && (
        <PromoBanner promo={promo} nextPlan={nextPlan} storeId={store.id} />
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue',   value: loading ? '—' : formatCurrency(revenue) },
          { label: 'Total Orders',    value: loading ? '—' : orders.length },
          { label: 'Pending Payment', value: loading ? '—' : pendingOrders },
          { label: 'Active Products', value: loading ? '—' : products.filter((p) => p.isActive).length },
        ].map((s) => (
          <div key={s.label} className="border border-[#E5E5E5] bg-white">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
            </div>
            <div className="px-5 py-5">
              <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Bank transfer alert */}
      {pendingBankTransfers > 0 && (
        <div className="border border-[#E5E5E5] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
              {pendingBankTransfers} Bank Transfer{pendingBankTransfers > 1 ? 's' : ''} Awaiting Verification
            </p>
            <p className="text-sm text-[#737373] mt-0.5">Review uploaded receipts and confirm payment.</p>
          </div>
          <Link
            href="/vendor/orders"
            className="bg-accent text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
          >
            Review
          </Link>
        </div>
      )}

      {/* Recent Orders */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recent Orders</p>
          <Link href="/vendor/orders" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
            View All →
          </Link>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-sm text-center text-[#737373]">Loading...</div>
        ) : orders.length === 0 ? (
          <div className="px-5 py-8 text-sm text-center text-[#737373]">No orders yet.</div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {orders.slice(0, 6).map((order) => (
              <Link
                key={order.id}
                href={`/vendor/orders?id=${order.id}`}
                className="px-5 py-3 flex items-center justify-between hover:bg-[#F5F5F5] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0A0A0A] truncate">{order.customerName}</p>
                  <p className="text-[11px] text-[#737373]">
                    {order.items.length} item{order.items.length > 1 ? 's' : ''} · {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                  <p className="text-xs sm:text-sm font-bold">{formatCurrency(order.total)}</p>
                  <div className="flex-shrink-0">
                    <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
