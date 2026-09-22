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
import BackButton from '../../../components/vendor/BackButton';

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
          <p className="font-bold text-ink">{c.displayName}</p>
          <p className="text-[11px] text-muted hidden sm:block">{c.email}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      hideOnMobile: true,
      render: (c: UserProfile) => (
        <span className="text-sm text-muted">{(c as UserProfile & { phone?: string }).phone ?? '—'}</span>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      hideOnMobile: true,
      render: (c: UserProfile) => <span className="text-muted">{formatDate(c.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (c: UserProfile) => (
        <button
          onClick={() => setSelected(c)}
          className="field-label rounded-full border border-hairline px-3.5 py-1.5 transition-colors hover:border-ink hover:text-ink"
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
    <div className="w-full space-y-6">
      <div>
        <p className="field-label mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Customers</h2>
      </div>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <input
          type="text"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-ui border border-hairline bg-page px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none sm:max-w-sm"
        />
        <div className="rounded-ui border border-hairline bg-page px-4 py-3">
          <p className="field-label">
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
    <div className="max-w-3xl space-y-6">
      <BackButton label="Back to Customers" onClick={onBack} />

      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-accent">
          <span className="text-[0.8125rem] font-medium text-white">
            {(customer.displayName ?? customer.email ?? 'U')
              .split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
          </span>
        </div>
        <div>
          <h2 className="text-2xl font-medium tracking-tight text-ink">{customer.displayName}</h2>
          <p className="text-sm text-muted">{customer.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        {/* Contact info */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Contact Details</p>
          </div>
          <div className="px-5 py-4 space-y-3">
            <div>
              <p className="field-label mb-0.5">Email</p>
              <p className="text-sm text-ink">{customer.email}</p>
            </div>
            <div>
              <p className="field-label mb-0.5">Phone</p>
              <p className="text-sm text-ink">{c.phone ?? '—'}</p>
            </div>
            <div>
              <p className="field-label mb-0.5">Address</p>
              <p className="text-sm text-ink">{c.address ?? '—'}</p>
            </div>
            <div>
              <p className="field-label mb-0.5">Customer Since</p>
              <p className="text-sm text-ink">{formatDate(customer.createdAt)}</p>
            </div>
          </div>
        </div>

        {/* Order stats */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Order Summary</p>
          </div>
          <div className="px-5 py-4 space-y-3">
            {[
              { label: 'Total Orders',  value: loadingOrders ? '—' : String(orders.length) },
              { label: 'Total Spent',   value: loadingOrders ? '—' : formatCurrency(totalSpent) },
              { label: 'Pending',       value: loadingOrders ? '—' : String(orders.filter((o) => o.status === 'pending_payment').length) },
              { label: 'Last Order',    value: loadingOrders ? '—' : (orders[0] ? formatDate(orders[0].createdAt) : '—') },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between">
                <p className="field-label">{s.label}</p>
                <p className="text-sm font-medium tnum text-ink">{s.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Order history */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Order History</p>
        </div>
        {loadingOrders ? (
          <div className="flex items-center justify-center px-5 py-8">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />
          </div>
        ) : orders.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm text-muted">No orders yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">#{o.id.slice(0, 12)}</p>
                  <p className="text-[0.8125rem] text-muted">
                    {formatDate(o.createdAt)} · {o.items.length} item{o.items.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-3">
                  <p className="text-sm font-medium tnum text-ink">{formatCurrency(o.total)}</p>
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
