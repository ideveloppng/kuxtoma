'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getAllCustomersForStore,
  getOrdersForCustomerInStore,
  formatCurrency,
  formatDate,
} from '../../../lib/firestore';
import type { Store, UserProfile, Order } from '../../../lib/types';
import Table from '../../../components/Table';
import Badge, { orderStatusBadge } from '../../../components/Badge';

export default function VendorCustomersPage() {
  const { user } = useAuth();
  const [store, setStore]         = useState<Store | null>(null);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [selected, setSelected]   = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) setCustomers(await getAllCustomersForStore(s.id));
      setLoading(false);
    });
  }, [user]);

  const filtered = customers.filter(
    (c) =>
      c.displayName?.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      render: (c: UserProfile) => (
        <div>
          <p className="font-bold text-[#0A0A0A]">{c.displayName}</p>
          <p className="text-[11px] text-[#737373] hidden sm:block">{c.email}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      hideOnMobile: true,
      render: (c: UserProfile) => (
        <span className="text-sm text-[#737373]">{(c as UserProfile & { phone?: string }).phone ?? '—'}</span>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      hideOnMobile: true,
      render: (c: UserProfile) => <span className="text-[#737373]">{formatDate(c.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (c: UserProfile) => (
        <button
          onClick={() => setSelected(c)}
          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors border border-[#E5E5E5] px-3 py-1.5 hover:border-black"
        >
          View
        </button>
      ),
    },
  ];

  if (selected && store) {
    return (
      <CustomerDetail
        customer={selected}
        storeId={store.id}
        onBack={() => setSelected(null)}
      />
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Customers</h2>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#E5E5E5] px-4 py-3 text-sm bg-white text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black w-full sm:max-w-sm"
        />
        <div className="border border-[#E5E5E5] bg-white px-4 py-3">
          <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">
            {loading ? '—' : `${customers.length} total`}
          </p>
        </div>
      </div>

      <Table
        columns={columns}
        data={filtered}
        loading={loading}
        emptyMessage="No customers have registered with your store yet."
      />
    </div>
  );
}

// ─── Customer detail ──────────────────────────────────────────────────────────

function CustomerDetail({
  customer,
  storeId,
  onBack,
}: {
  customer: UserProfile & { phone?: string; address?: string };
  storeId: string;
  onBack: () => void;
}) {
  const [orders, setOrders]     = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  useEffect(() => {
    getOrdersForCustomerInStore(storeId, customer.uid).then((o) => {
      setOrders(o);
      setLoadingOrders(false);
    }).catch(() => setLoadingOrders(false));
  }, [storeId, customer.uid]);

  const totalSpent = orders
    .filter((o) => !['cancelled', 'pending_payment'].includes(o.status))
    .reduce((s, o) => s + o.total, 0);

  const c = customer as UserProfile & { phone?: string; address?: string };

  return (
    <div className="space-y-6 max-w-3xl">
      <button
        onClick={onBack}
        className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
      >
        ← Back to Customers
      </button>

      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-[#0A0A0A] flex items-center justify-center flex-shrink-0">
          <span className="text-[13px] font-bold text-white">
            {(customer.displayName ?? customer.email ?? 'U')
              .split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
          </span>
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{customer.displayName}</h2>
          <p className="text-sm text-[#737373]">{customer.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        {/* Contact info */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Contact Details</p>
          </div>
          <div className="px-5 py-4 space-y-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-0.5">Email</p>
              <p className="text-sm text-[#0A0A0A]">{customer.email}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-0.5">Phone</p>
              <p className="text-sm text-[#0A0A0A]">{c.phone ?? '—'}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-0.5">Address</p>
              <p className="text-sm text-[#0A0A0A]">{c.address ?? '—'}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-0.5">Customer Since</p>
              <p className="text-sm text-[#0A0A0A]">{formatDate(customer.createdAt)}</p>
            </div>
          </div>
        </div>

        {/* Order stats */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Order Summary</p>
          </div>
          <div className="px-5 py-4 space-y-3">
            {[
              { label: 'Total Orders',  value: loadingOrders ? '—' : String(orders.length) },
              { label: 'Total Spent',   value: loadingOrders ? '—' : formatCurrency(totalSpent) },
              { label: 'Pending',       value: loadingOrders ? '—' : String(orders.filter((o) => o.status === 'pending_payment').length) },
              { label: 'Last Order',    value: loadingOrders ? '—' : (orders[0] ? formatDate(orders[0].createdAt) : '—') },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">{s.label}</p>
                <p className="text-sm font-bold text-[#0A0A0A]">{s.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Order history */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Order History</p>
        </div>
        {loadingOrders ? (
          <div className="px-5 py-8 flex items-center justify-center">
            <span className="w-4 h-4 border-2 border-[#0A0A0A] border-t-transparent animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm text-[#737373]">No orders yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {orders.map((o) => (
              <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0A0A0A]">#{o.id.slice(0, 12)}</p>
                  <p className="text-[11px] text-[#737373]">
                    {formatDate(o.createdAt)} · {o.items.length} item{o.items.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(o.total)}</p>
                  <Badge variant={orderStatusBadge(o.status)}>
                    {o.status.replace('_', ' ')}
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
