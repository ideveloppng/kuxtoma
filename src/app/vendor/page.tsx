'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, getProductsForStore, getVendorSubscriptionRequests, getActivePromosForPlan } from '../../lib/firestore';
import type { Store, Order, Product, SubscriptionRequest, PlanPromo } from '../../lib/types';
import Badge, { orderStatusBadge } from '../../components/Badge';
import { formatDate, formatCurrency } from '../../lib/firestore';
import { stockState, type StockState } from '../../lib/stock';
import Link from 'next/link';
import Stats from '../../components/dash/Stats';
import {
  IconBan, IconCalendar, IconChevronRight, IconClock, IconCreditCard, IconOrders, IconPlus, IconScissors, IconShare, IconTag, IconTruck, IconUsers,
} from '../../components/vendor/icons';

const DISCOUNT = { href: '/vendor/discounts', label: 'Discounts', icon: IconTag };
const CUSTOMERS = { href: '/vendor/customers', label: 'Customers', icon: IconUsers };
const DELIVERY = { href: '/vendor/settings/delivery', label: 'Delivery', icon: IconTruck };
const PAYMENTS = { href: '/vendor/settings/payment', label: 'Payments', icon: IconCreditCard };
const ORDERS = { href: '/vendor/orders', label: 'Orders', icon: IconOrders };

/** Shortcuts on the home page, by type of store. The first one is highlighted. */
const QUICK_ACTIONS: Record<string, { href: string; label: string; icon: typeof IconPlus }[]> = {
  storefront: [{ href: '/vendor/products?new=1', label: 'Add product', icon: IconPlus }, ORDERS, DISCOUNT, CUSTOMERS, DELIVERY, PAYMENTS],
  restaurant: [
    { href: '/vendor/products?new=1', label: 'Add menu item', icon: IconPlus }, ORDERS,
    { href: '/vendor/restaurant', label: 'Opening hours', icon: IconClock }, DISCOUNT, CUSTOMERS, DELIVERY,
  ],
  salon: [
    { href: '/vendor/salon/services', label: 'Add service', icon: IconPlus },
    { href: '/vendor/salon/appointments', label: 'Appointments', icon: IconCalendar },
    { href: '/vendor/salon/availability', label: 'Availability', icon: IconClock },
    { href: '/vendor/salon/blocked', label: 'Block a date', icon: IconBan }, DISCOUNT, CUSTOMERS,
  ],
  fashion: [
    { href: '/vendor/fashion/styles', label: 'Add style', icon: IconPlus },
    { href: '/vendor/fashion/orders', label: 'Custom orders', icon: IconOrders },
    { href: '/vendor/fashion/template', label: 'Measurements', icon: IconScissors }, DISCOUNT, CUSTOMERS, PAYMENTS,
  ],
};

const PLAN_ORDER = ['starter', 'growth', 'premium', 'enterprise'];
const REVENUE_STATUSES = ['paid', 'processing', 'ready', 'shipped', 'delivered'];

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

  const months = Array.from({ length: 6 }, (_, i) => {
    const from = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const to = new Date(now.getFullYear(), now.getMonth() - 4 + i, 1);
    const total = orders
      .filter((o) => REVENUE_STATUSES.includes(o.status) && o.createdAt.toDate() >= from && o.createdAt.toDate() < to)
      .reduce((acc, o) => acc + o.total, 0);
    return { label: from.toLocaleString('en', { month: 'short' }), total };
  });
  const bestMonth = Math.max(...months.map((m) => m.total), 1);

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.displayName?.split(' ')[0] ?? 'there';
  const recentOrders = orders.slice(0, 6);
  const plan = store?.plan ?? 'starter';
  const live = store?.status === 'approved';
  const inStock = (state: StockState) => products.filter((p) => stockState(p) === state);
  const sellsProducts = store?.storeType !== 'salon' && store?.storeType !== 'fashion';
  const stockCards = [
    ...(store?.storeType === 'restaurant' ? [] : [{ state: 'low', label: 'Low stock', items: inStock('low') }]),
    { state: 'out', label: store?.storeType === 'restaurant' ? 'Sold out' : 'Out of stock', items: inStock('out') },
  ];
  const actions = QUICK_ACTIONS[store?.storeType ?? 'storefront'] ?? QUICK_ACTIONS.storefront;
  const promoValue = promo && (promo.type === 'percentage' ? `${promo.value}% off` : `₦${promo.value.toLocaleString()} off`);

  return (
    <div className="space-y-4">
      <div className="kd-head pb-2">
        <div className="min-w-0">
          <h1 className="kd-title">{greeting}, {firstName}.</h1>
          {live && store && (
            <div className="kd-link">
              <span>{storeUrl(store).replace('https://', '')}</span>
              <button type="button" onClick={copyUrl}>{copied ? 'Copied' : 'Copy'}</button>
              <button type="button" onClick={shareUrl}><IconShare size={16} /> Share</button>
            </div>
          )}
        </div>
        <div className="kd-actions">
          {live && store && (
            <Link href={store.subdomain ? `https://${store.subdomain}.kuxtoma.com` : `/${store.slug}`} target="_blank" className="btn btn-secondary btn-md">
              <span className="btn-label">Visit store</span>
            </Link>
          )}
        </div>
      </div>

      {store && !live && (
        <div className={`kd-notice ${store.status === 'pending' ? 'is-wait' : 'is-bad'}`}>
          <p>
            <b>{store.status === 'pending' ? 'Your store is waiting for approval' : store.status === 'suspended' ? 'Your store has been suspended' : 'Your store was not approved'}</b>
            {store.status === 'pending' ? 'It goes live as soon as it is approved.' : 'Contact platform support to resolve this.'}
          </p>
        </div>
      )}

      {pendingBankTransfers > 0 && (
        <div className="kd-notice">
          <p>
            <b>{pendingBankTransfers} bank transfer{pendingBankTransfers > 1 ? 's' : ''} to check</b>
            Look at the receipt, then confirm the payment.
          </p>
          <Link href="/vendor/orders" className="btn btn-md"><span className="btn-label">Review</span></Link>
        </div>
      )}

      <div className="kd-money">
        <section className="kd-sales" aria-label="Sales">
          <div>
            <p>Sales this month</p>
            <p>{loading ? '—' : formatCurrency(thisMonthRevenue)}</p>
            <p>
              {growthPct !== null && <>{growthPct >= 0 ? 'Up' : 'Down'} {Math.abs(growthPct).toFixed(0)}% on last month. </>}
              {!loading && <>{formatCurrency(revenue)} in total.</>}
            </p>
          </div>
          <div className="kd-bars" role="img" aria-label={`Sales for the last six months: ${months.map((m) => `${m.label} ${formatCurrency(m.total)}`).join(', ')}`}>
            {months.map((m) => (
              <span key={m.label}><i style={{ height: `${(m.total / bestMonth) * 7.5}rem` }} />{m.label}</span>
            ))}
          </div>
        </section>
        <Stats
          items={[
            { label: 'Total orders', value: loading ? '—' : orders.length },
            { label: 'Waiting for payment', value: loading ? '—' : pendingOrders },
            { label: store?.storeType === 'restaurant' ? 'Active menu items' : 'Active products', value: loading ? '—' : products.filter((p) => p.isActive).length },
          ]}
        />
      </div>

      {sellsProducts && products.length > 0 && (
        <div className="kd-stock">
          {stockCards.map(({ state, label, items }) => (
            <Link key={state} href={`/vendor/products?stock=${state}`} className={items.length ? `is-${state}` : ''}>
              <span>{label}</span>
              <b>{items.length}</b>
              <small>{items.length ? items.map((p) => p.name).join(', ') : 'Nothing to restock'}</small>
              <IconChevronRight size={20} />
            </Link>
          ))}
        </div>
      )}

      <nav aria-label="Quick actions" className="kd-quick">
        {actions.map(({ href, label, icon: ActionIcon }) => (
          <Link key={href} href={href}>
            <ActionIcon size={21} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="kd-two">
        <section className="kd-card">
          <div className="kd-card-head">
            <h2>Recent orders</h2>
            <Link href="/vendor/orders" className="link-draw text-sm text-muted">View all</Link>
          </div>
          {loading || orders.length === 0 ? (
            <p className="px-6 pb-12 pt-8 text-center text-muted">{loading ? 'Loading…' : 'No orders yet. Share your store link to get your first one.'}</p>
          ) : (
            <div className="kd-orders">
              {recentOrders.map((order) => (
                <Link key={order.id} href={`/vendor/orders?id=${order.id}`}>
                  <b>{order.customerName}</b>
                  <span>{formatCurrency(order.total)}</span>
                  <small>{order.items.length} item{order.items.length > 1 ? 's' : ''}, {formatDate(order.createdAt)}</small>
                  <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        {store && (
          <section className="kd-plan">
            <div>
              <p>Your plan{!pendingUpgrade && store.planStatus && store.planStatus !== 'active' ? ` (${store.planStatus})` : ''}</p>
              <h2>{plan}</h2>
            </div>
            {pendingUpgrade ? (
              <p>Your upgrade to <span className="capitalize">{pendingUpgrade.requestedPlan}</span> is waiting for payment confirmation.</p>
            ) : promo && nextPlan ? (
              <p>
                {promo.description ?? `Upgrade to ${nextPlan} and save`}: {promoValue} the <span className="capitalize">{nextPlan}</span> plan with code <code>{promo.code}</code>
                {promo.expiresAt && <> until {formatDate(promo.expiresAt)}</>}.
              </p>
            ) : plan !== 'enterprise' && (
              <p>Upgrade for more products, analytics and your own domain.</p>
            )}
            {!pendingUpgrade && plan !== 'enterprise' && (
              <Link href="/vendor/plan" className="btn btn-md"><span className="btn-label">{plan === 'starter' || promo ? 'Upgrade plan' : 'Manage plan'}</span></Link>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
