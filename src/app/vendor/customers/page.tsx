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
import Image from 'next/image';
import Link from 'next/link';
import Stats from '../../../components/dash/Stats';
import { CallButton, Facts, MailButton, ViewHead } from '../../../components/dash/View';
import { IconBarChart, IconClock, IconOrders, IconWallet } from '../../../components/vendor/icons';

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
        <h1 className="kd-title">Customers</h1>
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

  const paid = orders.filter((o) => !['cancelled', 'pending_payment'].includes(o.status));
  const totalSpent = paid.reduce((s, o) => s + o.total, 0);

  const c = customer as UserProfile & { phone?: string; address?: string };

  return (
    <div className="space-y-4">
      <ViewHead back="Customers" onBack={onBack} eyebrow={`Customer since ${formatDate(customer.createdAt)}`} title={customer.displayName ?? customer.email ?? 'Customer'} sub={customer.email}>
        {customer.email && <MailButton email={customer.email} />}
        <CallButton phone={c.phone} />
      </ViewHead>

      <Stats
        items={[
          { label: 'Orders', value: loadingOrders ? '—' : orders.length, sub: loadingOrders ? undefined : orders[0] ? `Last on ${formatDate(orders[0].createdAt)}` : 'None yet', icon: <IconOrders size={19} />, tone: 'blue' },
          { label: 'Spent', value: loadingOrders ? '—' : formatCurrency(totalSpent), sub: 'Paid orders only', icon: <IconWallet size={19} />, tone: 'violet' },
          { label: 'Usual order', value: loadingOrders ? '—' : formatCurrency(paid.length ? totalSpent / paid.length : 0), sub: 'On average', icon: <IconBarChart size={19} />, tone: 'green' },
          { label: 'Waiting to pay', value: loadingOrders ? '—' : orders.filter((o) => o.status === 'pending_payment').length, sub: 'Not paid yet', icon: <IconClock size={19} />, tone: 'amber' },
        ]}
      />

      <div className="kd-two">
        <section className="kd-card">
          <div className="kd-card-head"><h2>Order history</h2></div>
          {loadingOrders || orders.length === 0 ? (
            <p className="px-6 pb-10 pt-6 text-muted">{loadingOrders ? 'Loading…' : 'No orders yet.'}</p>
          ) : (
            <div className="kd-rows">
              {orders.map((order) => (
                <Link key={order.id} href={`/vendor/orders?id=${order.id}`}>
                  <i>{order.items[0]?.imageUrl ? <Image src={order.items[0].imageUrl} alt="" fill sizes="44px" /> : order.items.length}</i>
                  <span>
                    <b>{order.items[0]?.productName ?? 'Order'}{order.items.length > 1 ? ` and ${order.items.length - 1} more` : ''}</b>
                    <small>#{order.id.slice(0, 10)}, {formatDate(order.createdAt)}</small>
                  </span>
                  <span>
                    <b>{formatCurrency(order.total)}</b>
                    <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
        <Facts title="Contact" rows={[['Email', customer.email], ['Phone', c.phone ?? 'Not given'], ['Address', c.address ?? 'Not given']]} />
      </div>
    </div>
  );
}
