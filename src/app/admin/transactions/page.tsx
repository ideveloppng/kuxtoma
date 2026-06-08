'use client';

import { useEffect, useState } from 'react';
import { getAllOrders } from '../../../lib/firestore';
import type { Order } from '../../../lib/types';
import Table from '../../../components/Table';
import Badge, { orderStatusBadge } from '../../../components/Badge';
import { formatDate, formatCurrency } from '../../../lib/firestore';

export default function AdminTransactionsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    getAllOrders().then((o) => { setOrders(o); setLoading(false); });
  }, []);

  const filtered = orders.filter((o) =>
    o.customerName.toLowerCase().includes(search.toLowerCase()) ||
    o.customerEmail.toLowerCase().includes(search.toLowerCase()) ||
    o.id.toLowerCase().includes(search.toLowerCase())
  );

  const totalRevenue = orders
    .filter((o) => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status))
    .reduce((acc, o) => acc + o.total, 0);

  const columns = [
    {
      key: 'id',
      header: 'Order ID',
      render: (o: Order) => (
        <span className="text-[11px] font-mono text-[#737373]">{o.id.slice(0, 10)}...</span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (o: Order) => (
        <div>
          <p className="font-bold text-[#0A0A0A]">{o.customerName}</p>
          <p className="text-[11px] text-[#737373]">{o.customerEmail}</p>
        </div>
      ),
    },
    {
      key: 'store',
      header: 'Store',
      render: (o: Order) => <span className="text-[#737373] text-[11px] font-mono">{o.storeId.slice(0, 8)}...</span>,
    },
    {
      key: 'method',
      header: 'Payment',
      render: (o: Order) => (
        <Badge variant="neutral">{o.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online'}</Badge>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      render: (o: Order) => <span className="font-bold">{formatCurrency(o.total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (o: Order) => (
        <Badge variant={orderStatusBadge(o.status)}>{o.status.replace('_', ' ')}</Badge>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (o: Order) => <span className="text-[#737373]">{formatDate(o.createdAt)}</span>,
    },
  ];

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Transaction Log</h2>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Orders', value: loading ? '—' : orders.length },
          { label: 'Paid', value: loading ? '—' : orders.filter((o) => o.status === 'paid').length },
          { label: 'Pending Payment', value: loading ? '—' : orders.filter((o) => o.status === 'pending_payment').length },
          { label: 'Platform GMV', value: loading ? '—' : formatCurrency(totalRevenue) },
        ].map((s) => (
          <div key={s.label} className="border border-[#E5E5E5] bg-white">
            <div className="px-4 py-3 border-b border-[#E5E5E5]">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
            </div>
            <div className="px-4 py-4">
              <p className="text-xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search by customer name, email, or order ID..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="border border-[#E5E5E5] px-4 py-3 text-sm bg-white text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black w-full max-w-md"
      />

      <Table columns={columns} data={filtered} loading={loading} emptyMessage="No transactions found." />
    </div>
  );
}
