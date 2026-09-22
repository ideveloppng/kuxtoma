'use client';

import { useEffect, useState } from 'react';
import { getAllStores, getAllOrders, getSubscriptionRequests } from '../../lib/firestore';
import type { Store, Order, SubscriptionRequest } from '../../lib/types';
import Badge, { orderStatusBadge } from '../../components/Badge';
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

  const stats = [
    { label: 'Total Vendors',     value: loading ? '—' : stores.length },
    { label: 'Pending Approval',  value: loading ? '—' : pendingVendors.length },
    { label: 'Active Vendors',    value: loading ? '—' : approvedVendors.length },
    { label: 'Total Orders',      value: loading ? '—' : orders.length },
    { label: 'Platform Revenue',  value: loading ? '—' : formatCurrency(platformRevenue) },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <p className="field-label mb-1">Overview</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Platform Dashboard</h2>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-5 py-4">
              <p className="field-label">{s.label}</p>
            </div>
            <div className="px-5 py-5">
              <p className="text-2xl font-medium tracking-tight text-ink tnum">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pending Approvals */}
      {pendingVendors.length > 0 && (
        <div className="rounded-ui border border-hairline bg-page">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">
              Pending Approvals
            </p>
            <Badge variant="warning">{pendingVendors.length} pending</Badge>
          </div>
          <div className="divide-y divide-hairline">
            {pendingVendors.slice(0, 5).map((store) => (
              <div key={store.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-ink">{store.name}</p>
                  <p className="mt-0.5 text-[0.8125rem] text-muted">{store.vendorEmail} · {store.category}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="warning">Pending</Badge>
                  <Link href="/admin/vendors" className="link-draw text-[0.8125rem] text-muted">
                    Review
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Plan Payments */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Recent Plan Payments</p>
          <Link href="/admin/subscriptions" className="link-draw text-[0.8125rem] text-muted">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-center text-sm text-muted">Loading...</div>
        ) : recentPlanPayments.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted">No plan payments yet.</div>
        ) : (
          <div className="divide-y divide-hairline">
            {recentPlanPayments.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-5 py-3 hover:bg-soft">
                <div>
                  <p className="text-sm font-medium text-ink">{r.storeName}</p>
                  <p className="text-[0.8125rem] text-muted">{r.vendorEmail} · {r.requestedPlan} plan · {formatDate(r.createdAt)}</p>
                </div>
                <p className="text-sm font-medium tnum text-ink">{r.amount}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
