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
import Button from '../../components/Button';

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
    <div className="flex flex-col gap-4 rounded-ui border border-accent/30 bg-accent/5 px-5 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="field-label mb-0.5 text-accent">
          Limited offer, {discount} on {nextPlan.charAt(0).toUpperCase() + nextPlan.slice(1)} plan
        </p>
        <p className="text-sm font-medium text-ink">
          {promo.description ?? `Upgrade to ${nextPlan.charAt(0).toUpperCase() + nextPlan.slice(1)} and save ${discount}`}
        </p>
        {promo.expiresAt && (
          <p className="text-[11px] text-muted mt-0.5">
            Expires {promo.expiresAt.toDate().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        <button
          onClick={copyCode}
          className="flex items-center gap-2 rounded-full border border-accent px-3 py-2 text-[0.75rem] font-medium text-accent transition-colors hover:bg-accent hover:text-white"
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
        <Link href="/vendor/plan" className="btn btn-primary btn-sm whitespace-nowrap">
          <span className="btn-label">Upgrade Now</span>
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
    shipped: 'bg-hairline',
    delivered: 'bg-success',
    cancelled: 'bg-danger',
  };
  return map[status] ?? 'bg-hairline';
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="field-label mb-1">Vendor Portal</p>
            <h2 className="text-2xl font-medium tracking-tight text-ink">
              {loading ? 'Loading...' : store?.name ?? 'Dashboard'}
            </h2>
          </div>
          {store?.status === 'approved' && (
            <div className="flex items-center gap-3">
              <Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>
              <Link
                href={store.subdomain ? `https://${store.subdomain}.kuxtoma.com` : `/${store.slug}`}
                target="_blank"
                className="btn btn-primary btn-sm"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                <span className="btn-label">Visit Store</span>
              </Link>
            </div>
          )}
        </div>

        {store?.status === 'approved' && (
          <div className="flex items-center gap-2 rounded-ui border border-hairline bg-soft px-4 py-2.5">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 text-muted">
              <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
            </svg>
            <p className="flex-1 truncate font-mono text-[0.8125rem] text-muted">{storeUrl(store)}</p>
            <button
              onClick={copyUrl}
              title="Copy store link"
              className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-[0.75rem] font-medium text-muted transition-colors hover:border-hairline hover:text-ink"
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
              className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-[0.75rem] font-medium text-muted transition-colors hover:border-hairline hover:text-ink"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
              Share
            </button>
          </div>
        )}

        {store?.status === 'suspended' && (
          <div className="rounded-ui border border-danger/60 bg-danger/10 px-5 py-4">
            <p className="field-label mb-1 text-danger-strong">Store Suspended</p>
            <p className="text-sm text-danger-strong">
              Your store has been suspended. Contact platform support to resolve this.
            </p>
          </div>
        )}

        {store && (
          <div className={`flex flex-col gap-3 rounded-ui px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
            pendingUpgrade ? 'border border-warning/60 bg-warning/10' : 'border border-hairline bg-page'
          }`}>
            <div className="flex items-center gap-3">
              <div>
                <p className={`field-label mb-0.5 ${pendingUpgrade ? 'text-warning-strong' : ''}`}>
                  Current Plan
                </p>
                <p className={`text-sm font-medium capitalize ${pendingUpgrade ? 'text-warning-strong' : 'text-ink'}`}>
                  {store.plan ?? 'Starter'}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[0.6875rem] font-medium ${
                pendingUpgrade           ? 'bg-warning/25 text-warning-strong' :
                store.planStatus === 'overdue'   ? 'bg-warning/15 text-warning-strong' :
                store.planStatus === 'cancelled' ? 'bg-danger/15 text-danger-strong' :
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
                <p className="text-[0.8125rem] text-warning-strong">
                  Upgrade to <span className="font-medium capitalize">{pendingUpgrade.requestedPlan}</span> is awaiting payment confirmation.
                </p>
              </div>
            ) : (store.plan ?? 'starter') !== 'enterprise' && (
              <Link href="/vendor/plan" className="btn btn-primary btn-sm whitespace-nowrap">
                <span className="btn-label">{(store.plan ?? 'starter') === 'starter' ? 'Upgrade Plan' : 'Manage Plan'}</span>
              </Link>
            )}
          </div>
        )}

        {promo && nextPlan && store && (
          <PromoBanner promo={promo} nextPlan={nextPlan} storeId={store.id} />
        )}

        <Card rounded={false} className="rounded-ui overflow-hidden">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <p className="field-label">Total Revenue</p>
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent-strong">
              <IconTrendingUp size={16} />
            </span>
          </div>
          <div className="px-6 py-7">
            <p className="text-4xl font-medium tracking-tight text-ink tnum sm:text-5xl">
              {loading ? '—' : formatCurrency(revenue)}
            </p>
          </div>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Total Orders',    value: loading ? '—' : orders.length },
            { label: 'Pending Payment', value: loading ? '—' : pendingOrders },
            { label: 'Active Products', value: loading ? '—' : products.filter((p) => p.isActive).length },
          ].map((s) => (
            <Card key={s.label} rounded={false} className="rounded-ui overflow-hidden">
              <div className="border-b border-hairline px-5 py-4">
                <p className="field-label">{s.label}</p>
              </div>
              <div className="px-5 py-5">
                <p className="text-2xl font-medium tracking-tight text-ink tnum">{s.value}</p>
              </div>
            </Card>
          ))}
        </div>

        {pendingBankTransfers > 0 && (
          <Card rounded={false} className="flex flex-col gap-3 rounded-ui px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-ink">
                {pendingBankTransfers} bank transfer{pendingBankTransfers > 1 ? 's' : ''} awaiting verification
              </p>
              <p className="mt-0.5 text-sm text-muted">Review uploaded receipts and confirm payment.</p>
            </div>
            <Link href="/vendor/orders" className="btn btn-primary btn-sm whitespace-nowrap">
              <span className="btn-label">Review</span>
            </Link>
          </Card>
        )}

        <Card rounded={false} className="rounded-ui overflow-hidden">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <p className="text-sm font-medium text-ink">Recent Orders</p>
            <Link href="/vendor/orders" className="link-draw text-[0.8125rem] text-muted">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="px-5 py-8 text-sm text-center text-muted">Loading...</div>
          ) : orders.length === 0 ? (
            <div className="px-5 py-8 text-sm text-center text-muted">No orders yet.</div>
          ) : (
            <div className="divide-y divide-hairline">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/vendor/orders?id=${order.id}`}
                  className="px-5 py-3 flex items-center justify-between hover:bg-soft transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{order.customerName}</p>
                    <p className="text-[0.8125rem] text-muted">
                      {order.items.length} item{order.items.length > 1 ? 's' : ''} · {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2 sm:gap-4">
                    <p className="text-xs font-medium tnum sm:text-sm">{formatCurrency(order.total)}</p>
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

      {/* ── Mobile ── */}
      <div className="lg:hidden -mx-4 -mt-6">
        <div className="border-b border-hairline bg-page px-5 pb-6 pt-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="mb-1 text-xs text-muted">{greeting},</p>
              <h1 className="mb-2 truncate text-2xl font-medium tracking-tight text-ink">{firstName}</h1>
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[0.8125rem] font-medium text-muted">{loading ? 'Loading…' : store?.name}</span>
                {store?.status === 'approved' && (
                  <span className="flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-full bg-accent">
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {loading ? '—' : `${orders.length} orders`} · <span className="capitalize">{store?.plan ?? 'starter'}</span> plan
              </p>
            </div>
            <div className="flex flex-shrink-0 items-center gap-2.5">
              <NotificationBell hasNew={pendingOrders > 0 || pendingBankTransfers > 0} variant="light" />
              <span className="flex h-[46px] w-[46px] flex-shrink-0 items-center justify-center rounded-full bg-accent text-[0.9375rem] font-medium text-white">
                {getInitials(profile?.displayName ?? firstName)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-soft px-5 pb-6 pt-5">
          <div className="rounded-ui border border-hairline bg-page px-5 pb-6 pt-5">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="field-label">This Month</p>
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent-strong">
                <IconTrendingUp size={16} />
              </span>
            </div>
            <p className="mb-1 text-[0.75rem] text-muted">Total Revenue</p>
            <p className="mb-3.5 text-[28px] font-medium tracking-tight text-ink tnum">
              {loading ? '—' : formatCurrency(thisMonthRevenue || revenue)}
            </p>
            {growthPct !== null && (
              <div className="mb-2.5 flex items-center gap-2">
                <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-medium ${growthPct >= 0 ? 'bg-success/15 text-success-strong' : 'bg-danger/15 text-danger-strong'}`}>
                  {growthPct >= 0 ? '↑' : '↓'} {Math.abs(growthPct).toFixed(1)}%
                </span>
                <span className="text-xs text-muted">vs last month</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-[0.75rem] text-muted">
              <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent" />
              {growthPct !== null && growthPct >= 0
                ? 'Revenue is growing steadily'
                : orders.length === 0 ? 'Add products to start selling' : 'Keep driving sales this month'}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard icon={<IconOrders size={16} />} value={loading ? '—' : orders.length} label="Orders" />
            <StatCard icon={<IconBox size={16} />} value={loading ? '—' : products.filter((p) => p.isActive).length} label="Products" />
            <StatCard icon={<IconClock size={16} />} value={loading ? '—' : pendingOrders} label="Pending" />
          </div>

          {pendingBankTransfers > 0 && (
            <Link
              href="/vendor/orders"
              className="mt-4 flex items-center gap-3 rounded-ui bg-accent px-4 py-3.5"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
                <IconCreditCard size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[0.8125rem] font-medium leading-tight text-white">
                  {pendingBankTransfers} Bank Transfer{pendingBankTransfers > 1 ? 's' : ''} Need Verification
                </p>
                <p className="mt-0.5 text-[0.75rem] text-white/70">Review and verify these payments to avoid delays.</p>
              </div>
            </Link>
          )}

          <p className="mb-3 mt-6 text-sm font-medium text-ink">Quick Actions</p>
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
              <Link key={action.label} href={action.href} className="flex flex-col items-center gap-2 rounded-ui border border-hairline bg-page py-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-page">
                  {action.icon}
                </span>
                <span className="text-center text-[0.6875rem] font-medium text-ink">{action.label}</span>
              </Link>
            ))}
            <button onClick={shareUrl} className="flex flex-col items-center gap-2 rounded-ui border border-hairline bg-page py-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-page">
                <IconLink size={18} />
              </span>
              <span className="text-center text-[0.6875rem] font-medium text-ink">Share Store</span>
            </button>
          </div>

          <div className="mb-3 mt-6 flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Recent Orders</p>
            <Link href="/vendor/orders" className="link-draw text-[0.75rem] text-accent">View all</Link>
          </div>
          <div className="overflow-hidden rounded-ui border border-hairline bg-page">
            {loading ? (
              <div className="px-4 py-8 text-center text-sm text-muted">Loading…</div>
            ) : orders.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted">No orders yet.</div>
            ) : (
              <div className="divide-y divide-hairline">
                {recentOrders.map((order) => (
                  <Link key={order.id} href={`/vendor/orders?id=${order.id}`} className="flex items-stretch gap-3 px-4 py-3">
                    <span className={`w-1 flex-shrink-0 rounded-full ${statusBarColor(order.status)}`} />
                    <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <p className="truncate text-[0.8125rem] font-medium text-ink">{order.customerName}</p>
                        <p className="text-[0.75rem] text-muted">
                          {order.items.length} item{order.items.length > 1 ? 's' : ''} · {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <p className="flex-shrink-0 text-[0.8125rem] font-medium tnum text-ink">{formatCurrency(order.total)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/vendor/plan"
            className="mt-6 flex items-center rounded-ui bg-ink px-5 py-5"
          >
            <span className="mr-3.5 flex h-[50px] w-[50px] flex-shrink-0 items-center justify-center rounded-full bg-accent text-white">
              <IconTrendingUp size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-sm font-medium text-page">Grow your business with Kuxtoma</p>
              <p className="text-[0.75rem] leading-relaxed text-page/60">Upgrade to Pro and unlock advanced analytics, custom domain, and more.</p>
            </div>
          </Link>
        </div>
      </div>
    </>
  );
}
