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

  const recentPlanPayments = subscriptions
    .filter((r) => r.status === 'approved')
    .slice(0, 8);

  const stats = [
    { label: 'Total Vendors',     value: loading ? '—' : stores.length },
    { label: 'Pending Approval',  value: loading ? '—' : pendingVendors.length },
    { label: 'Active Vendors',    value: loading ? '—' : approvedVendors.length },
    { label: 'Total Orders',      value: loading ? '—' : orders.length },
    { label: 'Platform Revenue',  value: loading ? '—' : formatCurrency(platformRevenue) },
  ];

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Overview</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Platform Dashboard</h2>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map((s) => (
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

      {/* Pending Approvals */}
      {pendingVendors.length > 0 && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
              Pending Approvals
            </p>
            <Badge variant="warning">{pendingVendors.length} pending</Badge>
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {pendingVendors.slice(0, 5).map((store) => (
              <div key={store.id} className="px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[#0A0A0A]">{store.name}</p>
                  <p className="text-[11px] text-[#737373] mt-0.5">{store.vendorEmail} · {store.category}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="warning">Pending</Badge>
                  <Link
                    href="/admin/vendors"
                    className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  >
                    Review →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Plan Payments */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recent Plan Payments</p>
          <Link
            href="/admin/subscriptions"
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
          >
            View All →
          </Link>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-center text-sm text-[#737373]">Loading...</div>
        ) : recentPlanPayments.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#737373]">No plan payments yet.</div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {recentPlanPayments.map((r) => (
              <div key={r.id} className="px-5 py-3 flex items-center justify-between hover:bg-[#F5F5F5]">
                <div>
                  <p className="text-sm font-bold text-[#0A0A0A]">{r.storeName}</p>
                  <p className="text-[11px] text-[#737373]">{r.vendorEmail} · {r.requestedPlan} plan · {formatDate(r.createdAt)}</p>
                </div>
                <p className="text-sm font-bold text-[#0A0A0A]">{r.amount}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
