'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, getProductsForStore, getVendorSubscriptionRequests, getActivePromosForPlan } from '../../lib/firestore';
import type { Store, Order, Product, SubscriptionRequest, PlanPromo } from '../../lib/types';
import Badge, { orderStatusBadge, storeStatusBadge } from '../../components/Badge';
import { formatDate, formatCurrency } from '../../lib/firestore';
import Link from 'next/link';
import Card from '../../components/vendor/Card';
import StatCard from '../../components/vendor/StatCard';
import { IconOrders, IconBox, IconClock, IconCreditCard, IconPlus, IconList, IconLink, IconTrendingUp } from '../../components/vendor/icons';
import NotificationBell from '../../components/vendor/NotificationBell';

const PLAN_ORDER = ['starter', 'growth', 'premium', 'enterprise'];
const REVENUE_STATUSES = ['paid', 'processing', 'ready', 'shipped', 'delivered'];

function PromoBanner({ promo, nextPlan }: { promo: PlanPromo; nextPlan: string; storeId: string }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    await navigator.clipboard.writeText(promo.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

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
      </div>
    </div>
  );
}

function getInitials(name: string): string {
  return name.split(' ').slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
}

function statusBarColor(status: string) {
  const map: Record<string, string> = {
    pending_payment: 'bg-warning',
    paid: 'bg-accent',
    processing: 'bg-accent',
    shipped: 'bg-[#C7C7CC]',
    delivered: 'bg-success',
    cancelled: 'bg-danger',
  };
  return map[status] ?? 'bg-[#C7C7CC]';
}

export default function VendorDashboard() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [store, setStore]       = useState<Store | null>(null);
  const [orders, setOrders]     = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [pendingUpgrade, setPendingUpgrade] = useState<SubscriptionRequest | null>(null);
  const [promo, setPromo]       = useState<PlanPromo | null>(null);
  const [nextPlan, setNextPlan] = useState('');
  const [copied, setCopied]     = useState(false);

  function storeUrl(s: Store): string {
    if (s.customDomain) return `https://${s.customDomain}`;
    if (s.subdomain)    return `https://${s.subdomain}.kuxtoma.com`;
    return `https://kuxtoma.com/${s.slug}`;
  }

  async function copyUrl() {
    if (!store) return;
    await navigator.clipboard.writeText(storeUrl(store));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function shareUrl() {
    if (!store) return;
    const url = storeUrl(store);
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      await navigator.share({ title: store.name, url });
    } else {
      await copyUrl();
    }
  }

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
      if (!s) {
        router.replace('/vendor/settings/profile');
        return;
      }
      setLoading(false);
    }
    load();
  }, [user, router]);

  const revenue = orders
    .filter((o) => REVENUE_STATUSES.includes(o.status))
    .reduce((acc, o) => acc + o.total, 0);
  const pendingOrders = orders.filter((o) => o.status === 'pending_payment').length;
  const pendingBankTransfers = orders.filter(
    (o) => o.status === 'pending_payment' && o.paymentMethod === 'bank_transfer'
  ).length;

  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const thisMonthRevenue = orders
    .filter((o) => REVENUE_STATUSES.includes(o.status) && o.createdAt.toDate() >= startOfThisMonth)
    .reduce((acc, o) => acc + o.total, 0);
  const lastMonthRevenue = orders
    .filter((o) => REVENUE_STATUSES.includes(o.status) && o.createdAt.toDate() >= startOfLastMonth && o.createdAt.toDate() < startOfThisMonth)
    .reduce((acc, o) => acc + o.total, 0);
  const growthPct = lastMonthRevenue > 0 ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 : null;

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.displayName?.split(' ')[0] ?? 'there';

  const recentOrders = orders.slice(0, 6);

  return (
    <>
      {/* ── Desktop ─────────────────────────────────────────────────────── */}
      <div className="hidden lg:block space-y-6 w-full">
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
                className="flex items-center gap-2 bg-accent text-white px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                Visit Store
              </Link>
            </div>
          )}
        </div>

        {store?.status === 'approved' && (
          <div className="flex items-center gap-2 border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-2.5">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2" className="flex-shrink-0">
              <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
            </svg>
            <p className="flex-1 text-[11px] text-[#737373] truncate font-mono">{storeUrl(store)}</p>
            <button
              onClick={copyUrl}
              title="Copy store link"
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors px-2 py-1 border border-transparent hover:border-[#E5E5E5]"
            >
              {copied ? (
                <>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  Copied
                </>
              ) : (
                <>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="1"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  Copy
                </>
              )}
            </button>
            <button
              onClick={shareUrl}
              title="Share store link"
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors px-2 py-1 border border-transparent hover:border-[#E5E5E5]"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
              Share
            </button>
          </div>
        )}

        {store?.status === 'suspended' && (
          <div className="border border-red-400 bg-red-50 px-5 py-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-red-600 mb-1">Store Suspended</p>
            <p className="text-sm text-red-700">
              Your store has been suspended. Contact platform support to resolve this.
            </p>
          </div>
        )}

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

        {promo && nextPlan && store && (
          <PromoBanner promo={promo} nextPlan={nextPlan} storeId={store.id} />
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Revenue',   value: loading ? '—' : formatCurrency(revenue) },
            { label: 'Total Orders',    value: loading ? '—' : orders.length },
            { label: 'Pending Payment', value: loading ? '—' : pendingOrders },
            { label: 'Active Products', value: loading ? '—' : products.filter((p) => p.isActive).length },
          ].map((s) => (
            <Card key={s.label} rounded={false}>
              <div className="px-5 py-4 border-b border-[#E5E5E5]">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
              </div>
              <div className="px-5 py-5">
                <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
              </div>
            </Card>
          ))}
        </div>

        {pendingBankTransfers > 0 && (
          <Card rounded={false} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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
          </Card>
        )}

        <Card rounded={false}>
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
              {recentOrders.map((order) => (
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
        </Card>
      </div>

      {/* ── Mobile — exact replica of the Expo app's Home tab ──────────────── */}
      <div className="lg:hidden -mx-4 -mt-6">
        <div className="bg-panel-dark px-5 pt-6 pb-10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-white/50 text-xs font-medium mb-1">{greeting},</p>
              <h1 className="text-white text-2xl font-extrabold mb-2 truncate">{firstName}!</h1>
              <div className="flex items-center gap-1.5">
                <span className="text-white/70 text-[13px] font-semibold truncate">{loading ? 'Loading…' : store?.name}</span>
                {store?.status === 'approved' && (
                  <span className="w-3.5 h-3.5 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </span>
                )}
              </div>
              <p className="text-white/40 text-xs mt-0.5">
                {loading ? '—' : `${orders.length} orders`} · <span className="capitalize">{store?.plan ?? 'starter'}</span> plan
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-shrink-0">
              <NotificationBell hasNew={pendingOrders > 0 || pendingBankTransfers > 0} variant="dark" />
              <span className="w-[46px] h-[46px] rounded-full bg-accent flex items-center justify-center text-white font-bold text-[15px] flex-shrink-0">
                {getInitials(profile?.displayName ?? firstName)}
              </span>
            </div>
          </div>
        </div>

        <div className="px-5 -mt-6">
          <div className="bg-[#1C1C36] border border-white/10 rounded-2xl px-5 pt-5 pb-8">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-white/50 text-xs font-semibold">This Month</p>
              <span className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-white flex-shrink-0">
                <IconTrendingUp size={16} />
              </span>
            </div>
            <p className="text-white/40 text-[11px] font-semibold uppercase tracking-wide mb-1">Total Revenue</p>
            <p className="text-white text-[28px] font-extrabold tracking-tight mb-3.5">
              {loading ? '—' : formatCurrency(thisMonthRevenue || revenue)}
            </p>
            {growthPct !== null && (
              <div className="flex items-center gap-2 mb-2.5">
                <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${growthPct >= 0 ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
                  {growthPct >= 0 ? '↑' : '↓'} {Math.abs(growthPct).toFixed(1)}%
                </span>
                <span className="text-white/40 text-xs">vs last month</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-white/40 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
              {growthPct !== null && growthPct >= 0
                ? 'Revenue is growing steadily'
                : orders.length === 0 ? 'Add products to start selling' : 'Keep driving sales this month'}
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-t-[28px] -mt-6 pt-7 px-5 pb-6 relative">
          <div className="flex gap-3 overflow-x-auto scrollbar-hide -mx-5 px-5 pb-1">
            <StatCard icon={<IconOrders size={16} />} value={loading ? '—' : orders.length} label="Orders" />
            <StatCard icon={<IconBox size={16} />} value={loading ? '—' : products.filter((p) => p.isActive).length} label="Products" />
            <StatCard icon={<IconClock size={16} />} value={loading ? '—' : pendingOrders} label="Pending" />
          </div>

          {pendingBankTransfers > 0 && (
            <Link
              href="/vendor/orders"
              className="mt-4 flex items-center gap-3 bg-accent rounded-2xl px-4 py-3.5"
            >
              <span className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white flex-shrink-0">
                <IconCreditCard size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-white text-[13px] font-bold leading-tight">
                  {pendingBankTransfers} Bank Transfer{pendingBankTransfers > 1 ? 's' : ''} Need Verification
                </p>
                <p className="text-white/70 text-[11px] mt-0.5">Review and verify these payments to avoid delays.</p>
              </div>
            </Link>
          )}

          <p className="mt-6 mb-3 text-ink text-[15px] font-bold">Quick Actions</p>
          <div className="grid grid-cols-4 gap-2.5">
            {[
              store?.storeType === 'fashion'
                ? { href: '/vendor/fashion/styles', icon: <IconPlus size={18} />, label: 'Add Style' }
                : store?.storeType === 'salon'
                ? { href: '/vendor/salon/services', icon: <IconPlus size={18} />, label: 'Add Service' }
                : store?.storeType === 'restaurant'
                ? { href: '/vendor/products?new=1', icon: <IconPlus size={18} />, label: 'Add Menu Item' }
                : { href: '/vendor/products?new=1', icon: <IconPlus size={18} />, label: 'New Product' },
              { href: '/vendor/orders', icon: <IconList size={18} />, label: 'View Orders' },
              { href: '/vendor/plan', icon: <IconTrendingUp size={18} />, label: 'Upgrade Plan' },
            ].map((action) => (
              <Link key={action.label} href={action.href} className="flex flex-col items-center gap-2 bg-white border border-[#EBEBEB] rounded-2xl py-4">
                <span className="w-11 h-11 rounded-xl bg-ink flex items-center justify-center text-white">
                  {action.icon}
                </span>
                <span className="text-[10px] font-bold text-ink text-center">{action.label}</span>
              </Link>
            ))}
            <button onClick={shareUrl} className="flex flex-col items-center gap-2 bg-white border border-[#EBEBEB] rounded-2xl py-4">
              <span className="w-11 h-11 rounded-xl bg-ink flex items-center justify-center text-white">
                <IconLink size={18} />
              </span>
              <span className="text-[10px] font-bold text-ink text-center">Share Store</span>
            </button>
          </div>

          <div className="mt-6 flex items-center justify-between mb-3">
            <p className="text-ink text-[15px] font-bold">Recent Orders</p>
            <Link href="/vendor/orders" className="text-accent text-[12px] font-semibold">View All</Link>
          </div>
          <div className="bg-white rounded-2xl border border-hairline overflow-hidden">
            {loading ? (
              <div className="px-4 py-8 text-sm text-center text-muted">Loading…</div>
            ) : orders.length === 0 ? (
              <div className="px-4 py-8 text-sm text-center text-muted">No orders yet.</div>
            ) : (
              <div className="divide-y divide-hairline">
                {recentOrders.map((order) => (
                  <Link key={order.id} href={`/vendor/orders?id=${order.id}`} className="flex items-stretch gap-3 px-4 py-3">
                    <span className={`w-1 rounded-full flex-shrink-0 ${statusBarColor(order.status)}`} />
                    <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-ink truncate">{order.customerName}</p>
                        <p className="text-[11px] text-muted">
                          {order.items.length} item{order.items.length > 1 ? 's' : ''} · {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <p className="text-[13px] font-bold text-ink flex-shrink-0">{formatCurrency(order.total)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/vendor/plan"
            className="mt-6 flex items-center bg-ink rounded-2xl px-5 py-5"
          >
            <span className="w-[50px] h-[50px] rounded-full bg-accent flex items-center justify-center text-white flex-shrink-0 mr-3.5">
              <IconTrendingUp size={22} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-bold mb-1">Grow your business with Kuxtoma</p>
              <p className="text-white/50 text-[11px] leading-relaxed">Upgrade to Pro and unlock advanced analytics, custom domain, and more.</p>
            </div>
          </Link>
        </div>
      </div>
    </>
  );
}
