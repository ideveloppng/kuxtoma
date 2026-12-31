'use client';

import Stats from '../../components/dash/Stats';
import { useEffect, useState } from 'react';
import { getAllStores, getAllOrders, getSubscriptionRequests } from '../../lib/firestore';
import type { Store, Order, SubscriptionRequest } from '../../lib/types';
import Badge from '../../components/Badge';
import Bars from '../../components/dash/Bars';
import Hero, { type HeroTile } from '../../components/dash/Hero';
import Ring from '../../components/dash/Ring';
import { IconCheck, IconClock, IconCreditCard, IconGlobe, IconOrders, IconStorefront } from '../../components/vendor/icons';
import Image from 'next/image';
import { formatDate, formatCurrency } from '../../lib/firestore';
import Link from 'next/link';

function parseAmount(amount: string): number {
  const n = parseFloat(amount.replace(/[₦,\s]/g, ''));
  return isNaN(n) ? 0 : n;
}

export default function AdminDashboard() {
  const [stores, setStores] = useState<Store[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllStores(), getAllOrders(), getSubscriptionRequests()]).then(([s, o, sub]) => {
      setStores(s);
      setOrders(o);
      setSubscriptions(sub);
      setLoading(false);
    });
  }, []);

  const pendingVendors  = stores.filter((s) => s.status === 'pending');
  const approvedVendors = stores.filter((s) => s.status === 'approved');

  const platformRevenue = subscriptions
    .filter((r) => r.status === 'approved')
    .reduce((acc, r) => acc + parseAmount(r.amount), 0);

  const recentPlanPayments = subscriptions.slice(0, 8); // all statuses, sorted by date desc

  const requests = subscriptions.filter((r) => r.status === 'pending');
  const domains = stores.filter((s) => s.customDomain && s.customDomainStatus !== 'active');
  const suspended = stores.filter((s) => s.status === 'suspended' || s.status === 'rejected');
  const toDo = pendingVendors.length + requests.length + domains.length;

  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const from = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const to = new Date(now.getFullYear(), now.getMonth() - 4 + i, 1);
    const value = subscriptions
      .filter((r) => r.status === 'approved' && r.createdAt.toDate() >= from && r.createdAt.toDate() < to)
      .reduce((acc, r) => acc + parseAmount(r.amount), 0);
    return { label: from.toLocaleString('en', { month: 'short' }), value, text: formatCurrency(value) };
  });
  const [lastMonth, thisMonth] = [months[4].value, months[5].value];

  const newThisMonth = (items: (Store | Order)[]) =>
    items.filter((item) => item.createdAt.toDate() >= new Date(now.getFullYear(), now.getMonth(), 1)).length;

  const some = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const tiles: HeroTile[] = [
    { href: '/admin/vendors', icon: <IconStorefront size={19} />, title: some(pendingVendors.length, 'vendor to approve', 'vendors to approve'), sub: pendingVendors.map((s) => s.name).join(', ') || 'Nobody is waiting', tone: pendingVendors.length ? 'todo' : undefined },
    { href: '/admin/subscriptions', icon: <IconCreditCard size={19} />, title: some(requests.length, 'plan request', 'plan requests'), sub: requests.map((r) => r.storeName).join(', ') || 'All answered', tone: requests.length ? 'low' : undefined },
    { href: '/admin/domains', icon: <IconGlobe size={19} />, title: some(domains.length, 'domain to set up', 'domains to set up'), sub: domains.map((s) => s.customDomain).join(', ') || 'All connected', tone: domains.length ? 'low' : undefined },
  ];

  const vendorRing = (
    <Ring
      title="Vendors"
      value={`${Math.round((approvedVendors.length / Math.max(stores.length, 1)) * 100)}%`}
      caption="active"
      parts={[
        { label: 'Active', value: approvedVendors.length, color: '#6b6cf4' },
        { label: 'Waiting', value: pendingVendors.length, color: '#f0b23e' },
        { label: 'Suspended or rejected', value: suspended.length, color: '#e5655c' },
      ]}
    />
  );

  return (
    <div className="space-y-4">
      <h1 className="kd-title">Platform Dashboard</h1>

      <Hero
        eyebrow="Kuxtoma today"
        lead={loading ? 'Getting the numbers.' : `${formatCurrency(platformRevenue)} earned from plans.`}
        strong={loading ? '' : toDo ? `${some(toDo, 'thing needs', 'things need')} you.` : 'You are all caught up.'}
        tiles={loading ? [] : tiles}
      />

      <Stats
        items={[
          { label: 'Total vendors', value: loading ? '—' : stores.length, sub: loading ? undefined : `${newThisMonth(stores)} new this month`, icon: <IconStorefront size={19} />, tone: 'violet', href: '/admin/vendors' },
          { label: 'Active vendors', value: loading ? '—' : approvedVendors.length, sub: loading ? undefined : 'Approved and open', icon: <IconCheck size={19} />, tone: 'green', href: '/admin/vendors' },
          { label: 'Pending approval', value: loading ? '—' : pendingVendors.length, sub: loading ? undefined : pendingVendors.length ? 'Waiting for you' : 'Nobody is waiting', icon: <IconClock size={19} />, tone: 'amber', href: '/admin/vendors' },
          { label: 'Total orders', value: loading ? '—' : orders.length, sub: loading ? undefined : `${newThisMonth(orders)} this month`, icon: <IconOrders size={19} />, tone: 'blue', href: '/admin/analytics' },
        ]}
      />

      <div className="kd-two">
        {pendingVendors.length > 0 && (
          <section className="kd-card">
            <div className="kd-card-head">
              <h2>Needs your decision</h2>
              <Link href="/admin/vendors" className="link-draw text-sm text-muted">View all</Link>
            </div>
            <div className="kd-rows">
              {pendingVendors.slice(0, 5).map((store) => (
                <Link key={store.id} href="/admin/vendors">
                  <i>{store.logoUrl ? <Image src={store.logoUrl} alt="" fill sizes="44px" /> : store.name.slice(0, 1)}</i>
                  <span><b>{store.name}</b><small>{store.vendorEmail}, {store.category}</small></span>
                  <span><Badge variant="warning">Pending</Badge></span>
                  <em className="is-main">Review</em>
                </Link>
              ))}
            </div>
          </section>
        )}
        {pendingVendors.length > 0 && vendorRing}
        <section className="kd-card">
          <div className="kd-card-head">
            <h2>Recent plan payments</h2>
            <Link href="/admin/subscriptions" className="link-draw text-sm text-muted">View all</Link>
          </div>
          {loading || recentPlanPayments.length === 0 ? (
            <p className="px-6 pb-12 pt-8 text-center text-muted">{loading ? 'Loading…' : 'No plan payments yet.'}</p>
          ) : (
            <div className="kd-rows">
              {recentPlanPayments.map((r) => (
                <Link key={r.id} href="/admin/subscriptions">
                  <i>{r.storeName.slice(0, 1)}</i>
                  <span><b>{r.storeName}</b><small><span className="capitalize">{r.requestedPlan}</span> plan, {formatDate(r.createdAt)}</small></span>
                  <span><b>{r.amount}</b><Badge variant={r.status === 'approved' ? 'active' : r.status === 'rejected' ? 'error' : 'warning'}>{r.status}</Badge></span>
                  <em className={r.status === 'pending' ? 'is-main' : ''}>{r.status === 'pending' ? 'Review' : 'View'}</em>
                </Link>
              ))}
            </div>
          )}
        </section>
        {pendingVendors.length === 0 && vendorRing}
        <Bars
          title="Plan income, last 6 months"
          total={formatCurrency(months.reduce((sum, m) => sum + m.value, 0))}
          change={lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : null}
          data={months}
        />
      </div>
    </div>
  );
}
