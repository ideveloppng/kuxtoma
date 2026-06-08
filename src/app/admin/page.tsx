'use client';

import { useEffect, useState } from 'react';
import { getAllStores, getAllOrders } from '../../lib/firestore';
import type { Store, Order } from '../../lib/types';
import Badge, { storeStatusBadge, orderStatusBadge } from '../../components/Badge';
import { formatDate, formatCurrency } from '../../lib/firestore';
import Link from 'next/link';

export default function AdminDashboard() {
  const [stores, setStores] = useState<Store[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllStores(), getAllOrders()]).then(([s, o]) => {
      setStores(s);
      setOrders(o);
      setLoading(false);
    });
  }, []);

  const pendingVendors = stores.filter((s) => s.status === 'pending');
  const approvedVendors = stores.filter((s) => s.status === 'approved');
  const totalRevenue = orders.filter((o) => o.status !== 'cancelled').reduce((acc, o) => acc + o.total, 0);

  const stats = [
    { label: 'Total Vendors', value: loading ? '—' : stores.length },
    { label: 'Pending Approval', value: loading ? '—' : pendingVendors.length },
    { label: 'Active Vendors', value: loading ? '—' : approvedVendors.length },
    { label: 'Total Orders', value: loading ? '—' : orders.length },
    { label: 'Platform Revenue', value: loading ? '—' : formatCurrency(totalRevenue) },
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

      {/* Recent Orders */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recent Orders</p>
          <Link
            href="/admin/transactions"
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
          >
            View All →
          </Link>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-center text-sm text-[#737373]">Loading...</div>
        ) : orders.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#737373]">No orders yet.</div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {orders.slice(0, 8).map((order) => (
              <div key={order.id} className="px-5 py-3 flex items-center justify-between hover:bg-[#F5F5F5]">
                <div>
                  <p className="text-sm font-bold text-[#0A0A0A]">{order.customerName}</p>
                  <p className="text-[11px] text-[#737373]">{formatDate(order.createdAt)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(order.total)}</p>
                  <Badge variant={orderStatusBadge(order.status)}>
                    {order.status.replace('_', ' ')}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
