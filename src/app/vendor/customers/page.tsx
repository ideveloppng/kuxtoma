'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getAllCustomersForStore } from '../../../lib/firestore';
import type { Store, UserProfile } from '../../../lib/types';
import Table from '../../../components/Table';
import { formatDate } from '../../../lib/firestore';

export default function VendorCustomersPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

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
      c.displayName.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      render: (c: UserProfile) => (
        <div>
          <p className="font-bold text-[#0A0A0A]">{c.displayName}</p>
          <p className="text-[11px] text-[#737373]">{c.email}</p>
        </div>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (c: UserProfile) => <span className="text-[#737373]">{formatDate(c.createdAt)}</span>,
    },
    {
      key: 'uid',
      header: 'User ID',
      render: (c: UserProfile) => (
        <span className="text-[11px] font-mono text-[#737373]">{c.uid.slice(0, 12)}...</span>
      ),
    },
  ];

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Customers</h2>
      </div>

      <div className="flex items-center gap-4">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#E5E5E5] px-4 py-3 text-sm bg-white text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black w-full max-w-sm"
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
