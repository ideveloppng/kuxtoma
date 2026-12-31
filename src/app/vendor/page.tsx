'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, getProductsForStore, getVendorSubscriptionRequests, getActivePromosForPlan } from '../../lib/firestore';
import { useSubscriptions } from '../../lib/useSubscriptions';
import type { Store, Order, Product, SubscriptionRequest, PlanPromo } from '../../lib/types';
import Badge, { orderStatusBadge } from '../../components/Badge';
import { formatDate, formatCurrency } from '../../lib/firestore';
import { stockState, type StockState } from '../../lib/stock';
import Link from 'next/link';
import Image from 'next/image';
import Bars from '../../components/dash/Bars';
import Hero, { type HeroTile } from '../../components/dash/Hero';
import Ring from '../../components/dash/Ring';
import Stats from '../../components/dash/Stats';
import { IconBan, IconBox, IconCalendar, IconClock, IconCreditCard, IconOrders, IconPlus, IconScissors, IconShare, IconTag, IconTruck, IconUsers, IconWallet } from '../../components/vendor/icons';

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
  const subscriptionsOn = useSubscriptions();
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

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.displayName?.split(' ')[0] ?? 'there';
  const recentOrders = orders.slice(0, 6);
  const plan = store?.plan ?? 'starter';
  const live = store?.status === 'approved';
  const inState = (state: StockState) => products.filter((p) => stockState(p) === state);
  const activeProducts = products.filter((p) => p.isActive).length;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const ordersThisMonth = orders.filter((o) => o.createdAt.toDate() >= monthStart).length;
  const owed = orders.filter((o) => o.status === 'pending_payment').reduce((sum, o) => sum + o.total, 0);
  const isRestaurant = store?.storeType === 'restaurant';
  const sellsProducts = store?.storeType !== 'salon' && store?.storeType !== 'fashion' && products.length > 0;
  const low = isRestaurant ? [] : inState('low');
  const out = inState('out');
  const stocked = products.filter((p) => p.isActive).length - low.length - out.length;
  const toDo = pendingOrders + (sellsProducts ? low.length + out.length : 0);
  const names = (items: Product[]) => (items.length ? items.map((p) => p.name).join(', ') : 'Nothing to restock');

  const tiles: HeroTile[] = [
    pendingBankTransfers > 0
      ? { href: '/vendor/orders', icon: <IconCreditCard size={19} />, title: `${pendingBankTransfers} bank transfer${pendingBankTransfers > 1 ? 's' : ''} to check`, sub: 'Look at the receipt, then confirm', tone: 'todo' }
      : { href: '/vendor/orders', icon: <IconCreditCard size={19} />, title: `${pendingOrders} waiting for payment`, sub: pendingOrders ? 'See these orders' : 'Every order is paid', tone: pendingOrders ? 'todo' : undefined },
    ...(sellsProducts && !isRestaurant
      ? [{ href: '/vendor/products?stock=low', icon: <IconBox size={19} />, title: `${low.length} low in stock`, sub: names(low), tone: low.length ? 'low' as const : undefined }] : []),
    ...(sellsProducts
      ? [{ href: '/vendor/products?stock=out', icon: <IconBan size={19} />, title: `${out.length} ${isRestaurant ? 'sold out' : 'out of stock'}`, sub: names(out), tone: out.length ? 'out' as const : undefined }] : []),
  ];
  const actions = QUICK_ACTIONS[store?.storeType ?? 'storefront'] ?? QUICK_ACTIONS.storefront;
  const promoValue = promo && (promo.type === 'percentage' ? `${promo.value}% off` : `₦${promo.value.toLocaleString()} off`);

  const salesChart = (
    <Bars
      title="Sales, last 6 months"
      total={formatCurrency(months.reduce((sum, m) => sum + m.total, 0))}
      change={growthPct}
      data={months.map((m) => ({ label: m.label, value: m.total, text: formatCurrency(m.total) }))}
    />
  );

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

      <Hero
        eyebrow="Your store this month"
        lead={loading ? 'Getting your numbers.' : `${formatCurrency(thisMonthRevenue)} sold.`}
        strong={loading ? '' : toDo ? `${toDo} thing${toDo > 1 ? 's' : ''} need${toDo > 1 ? '' : 's'} you.` : 'You are all caught up.'}
        tiles={loading ? [] : tiles}
      />

      <Stats
        items={[
          { label: 'Total sales', value: loading ? '—' : formatCurrency(revenue), sub: loading ? undefined : `${formatCurrency(thisMonthRevenue)} this month`, icon: <IconWallet size={19} />, tone: 'violet', href: '/vendor/analytics' },
          { label: 'Total orders', value: loading ? '—' : orders.length, sub: loading ? undefined : `${ordersThisMonth} this month`, icon: <IconOrders size={19} />, tone: 'blue', href: '/vendor/orders' },
          { label: 'Waiting for payment', value: loading ? '—' : pendingOrders, sub: loading ? undefined : pendingOrders ? `${formatCurrency(owed)} to come` : 'Every order is paid', icon: <IconClock size={19} />, tone: 'amber', href: '/vendor/orders' },
          { label: isRestaurant ? 'Active menu items' : 'Active products', value: loading ? '—' : activeProducts, sub: loading ? undefined : products.length > activeProducts ? `${products.length - activeProducts} hidden` : 'All showing in your store', icon: <IconBox size={19} />, tone: 'green', href: '/vendor/products' },
        ]}
      />

      <nav aria-label="Quick actions" className="kd-quick overflow-x-auto">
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
            <div className="kd-rows">
              {recentOrders.map((order) => {
                const first = order.items[0];
                return (
                  <Link key={order.id} href={`/vendor/orders?id=${order.id}`}>
                    <i>{first?.imageUrl ? <Image src={first.imageUrl} alt="" fill sizes="44px" /> : order.customerName.slice(0, 1)}</i>
                    <span>
                      <b>{order.customerName}</b>
                      <small>{first?.productName ?? 'Order'}{order.items.length > 1 ? ` and ${order.items.length - 1} more` : ''}, {formatDate(order.createdAt)}</small>
                    </span>
                    <span>
                      <b>{formatCurrency(order.total)}</b>
                      <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                    </span>
                    <em className={order.status === 'pending_payment' ? 'is-main' : ''}>{order.status === 'pending_payment' ? 'Review' : 'View'}</em>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
        {sellsProducts && (
          <Ring
            tall
            title={isRestaurant ? 'Your menu' : 'Your stock'}
            value={`${Math.round((stocked / Math.max(stocked + low.length + out.length, 1)) * 100)}%`}
            caption={isRestaurant ? 'available' : 'well stocked'}
            parts={[
              { label: isRestaurant ? 'Available' : 'Well stocked', value: stocked, color: '#6b6cf4', href: '/vendor/products' },
              ...(isRestaurant ? [] : [{ label: 'Low', value: low.length, color: '#f0b23e', href: '/vendor/products?stock=low' }]),
              { label: isRestaurant ? 'Sold out' : 'Out of stock', value: out.length, color: '#e5655c', href: '/vendor/products?stock=out' },
            ]}
          />
        )}
        {sellsProducts && salesChart}
        {store && subscriptionsOn === false && (
          <section className="kd-plan">
            <div>
              <p>Your plan</p>
              <h2>All features</h2>
            </div>
            <p>Everything on Kuxtoma is free right now: unlimited products, online payments and your own domain.</p>
          </section>
        )}
        {store && subscriptionsOn && (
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
        {!sellsProducts && salesChart}
      </div>
    </div>
  );
}
