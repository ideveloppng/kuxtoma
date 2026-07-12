'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { subscribeToAllStores, updateStore, deleteStore, getUser } from '../../../lib/firestore';
import type { Store, UserProfile } from '../../../lib/types';
import Table from '../../../components/Table';
import Badge, { storeStatusBadge } from '../../../components/Badge';
import Button from '../../../components/Button';
import { formatDate } from '../../../lib/firestore';
import { sendEmail } from '../../../lib/sendEmail';
import toast from 'react-hot-toast';

type Filter = 'all' | 'pending' | 'approved' | 'suspended' | 'rejected';
const FILTERS: Filter[] = ['all', 'pending', 'approved', 'suspended', 'rejected'];

// ─── Detail panel ─────────────────────────────────────────────────────────────

function VendorDetail({
  store,
  onBack,
  onAction,
  actionLoading,
}: {
  store: Store;
  onBack: () => void;
  onAction: (storeId: string, action: 'approved' | 'rejected' | 'suspended' | 'reinstated' | 'deleted') => Promise<void>;
  actionLoading: boolean;
}) {
  const [vendor, setVendor] = useState<UserProfile | null>(null);

  useEffect(() => {
    getUser(store.vendorId).then(setVendor).catch(() => {});
  }, [store.vendorId]);

  async function confirm(action: Parameters<typeof onAction>[1]) {
    if (action === 'deleted') {
      if (!window.confirm(`Permanently delete "${store.name}" and all its data? This cannot be undone.`)) return;
    }
    await onAction(store.id, action);
  }

  const INFO_ROWS = [
    { label: 'Store Name',    value: store.name },
    { label: 'Category',      value: store.category },
    { label: 'Description',   value: store.description || '—' },
    { label: 'Contact Email', value: store.contactEmail },
    { label: 'Contact Phone', value: store.contactPhone || '—' },
    { label: 'Address',       value: store.address || '—' },
    { label: 'Tax ID / RC',   value: store.taxId || '—' },
    { label: 'Applied',       value: formatDate(store.createdAt) },
    { label: 'Last Updated',  value: formatDate(store.updatedAt) },
  ];

  const VENDOR_ROWS = [
    { label: 'Full Name',  value: vendor?.displayName ?? '—' },
    { label: 'Email',      value: store.vendorEmail },
    { label: 'Vendor UID', value: store.vendorId },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Back + heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors mb-3 flex items-center gap-1"
          >
            ← Back to Vendors
          </button>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {store.name}
          </h2>
          <p className="text-sm text-[#737373] mt-0.5">{store.vendorEmail}</p>
        </div>
        <Badge variant={storeStatusBadge(store.status)} className="self-start sm:self-auto">
          {store.status}
        </Badge>
      </div>

      {/* Logo + banner preview */}
      {(store.logoUrl || store.bannerUrl) && (
        <div className="border border-[#E5E5E5] bg-white overflow-hidden">
          {store.bannerUrl && (
            <div className="relative h-32 w-full bg-[#F5F5F5]">
              <Image src={store.bannerUrl} alt="Banner" fill className="object-cover" />
            </div>
          )}
          {store.logoUrl && (
            <div className="px-5 py-4 flex items-center gap-3 border-t border-[#E5E5E5]">
              <div className="relative w-12 h-12 border border-[#E5E5E5] overflow-hidden flex-shrink-0">
                <Image src={store.logoUrl} alt="Logo" fill className="object-cover" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Store Logo</p>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Store info */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Store Details</p>
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {INFO_ROWS.map(({ label, value }) => (
              <div key={label} className="px-5 py-3 flex items-start justify-between gap-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] flex-shrink-0 mt-0.5">
                  {label}
                </p>
                <p className="text-sm text-[#0A0A0A] text-right break-all">{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Vendor info + docs */}
        <div className="space-y-4">
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Vendor Details</p>
            </div>
            <div className="divide-y divide-[#E5E5E5]">
              {VENDOR_ROWS.map(({ label, value }) => (
                <div key={label} className="px-5 py-3 flex items-start justify-between gap-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] flex-shrink-0 mt-0.5">
                    {label}
                  </p>
                  <p className="text-sm text-[#0A0A0A] text-right break-all">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Registration document */}
          {store.registrationDocUrl && (
            <div className="border border-[#E5E5E5] bg-white">
              <div className="px-5 py-4 border-b border-[#E5E5E5]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Registration Document</p>
              </div>
              <div className="px-5 py-4">
                <a
                  href={store.registrationDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  View Document
                </a>
              </div>
            </div>
          )}

          {/* Payment config summary */}
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment Methods</p>
            </div>
            <div className="px-5 py-4 flex items-center gap-3">
              {store.enableBankTransfer && (
                <Badge variant="neutral">Bank Transfer</Badge>
              )}
              {store.enableOnlinePayments && (
                <Badge variant="neutral">Online Payments</Badge>
              )}
              {!store.enableBankTransfer && !store.enableOnlinePayments && (
                <p className="text-sm text-[#737373]">None configured</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Action bar */}
      <div className="border border-[#E5E5E5] bg-white px-5 py-5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">Actions</p>
        <div className="flex flex-wrap items-center gap-3">
          {store.status === 'pending' && (
            <>
              <Button onClick={() => confirm('approved')} loading={actionLoading}>
                Approve Store
              </Button>
              <Button variant="destructive" onClick={() => confirm('rejected')} loading={actionLoading}>
                Reject
              </Button>
            </>
          )}

          {store.status === 'rejected' && (
            <Button onClick={() => confirm('approved')} loading={actionLoading}>
              Approve Anyway
            </Button>
          )}

          {store.status === 'approved' && (
            <Button variant="destructive" onClick={() => confirm('suspended')} loading={actionLoading}>
              Suspend Store
            </Button>
          )}

          {store.status === 'suspended' && (
            <>
              <Button onClick={() => confirm('reinstated')} loading={actionLoading}>
                Reinstate Store
              </Button>
            </>
          )}

          {/* Delete is always available */}
          <Button
            variant="destructive"
            onClick={() => confirm('deleted')}
            loading={actionLoading}
            className="ml-auto"
          >
            Delete Store
          </Button>
        </div>

        {store.status === 'approved' && store.id && (
          <p className="text-[11px] text-[#737373] mt-4">
            Store is live at{' '}
            <a
              href={`/${store.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#0A0A0A] hover:underline"
            >
              /store/{store.slug}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdminVendorsPage() {
  const [stores, setStores]             = useState<Store[]>([]);
  const [loading, setLoading]           = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [filter, setFilter]             = useState<Filter>('pending');
  const [selected, setSelected]         = useState<Store | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAllStores(
      (s) => { setStores(s); setLoading(false); },
      () => { setLoading(false); toast.error('Failed to load vendors. Check your connection or Firestore rules.'); }
    );
    return unsubscribe;
  }, []);

  async function handleAction(
    storeId: string,
    action: 'approved' | 'rejected' | 'suspended' | 'reinstated' | 'deleted'
  ) {
    setActionLoading(true);
    try {
      if (action === 'deleted') {
        await deleteStore(storeId);
        setStores((prev) => prev.filter((s) => s.id !== storeId));
        setSelected(null);
        toast.success('Store deleted');
      } else {
        const status = action === 'reinstated' ? 'approved' : action;
        await updateStore(storeId, { status });
        setStores((prev) => prev.map((s) => s.id === storeId ? { ...s, status } : s));
        setSelected((prev) => prev?.id === storeId ? { ...prev, status } : prev);
        toast.success(`Store ${action}`);
        // Send email notification to vendor
        const target = stores.find((s) => s.id === storeId);
        if (target) {
          if (status === 'approved') {
            sendEmail('store_approved', { vendorName: target.name, vendorEmail: target.vendorEmail, storeName: target.name, storeSlug: target.slug });
          } else if (status === 'rejected') {
            sendEmail('store_rejected', { vendorName: target.name, vendorEmail: target.vendorEmail, storeName: target.name });
          } else if (status === 'suspended') {
            sendEmail('store_suspended', { vendorName: target.name, vendorEmail: target.vendorEmail, storeName: target.name });
          }
        }
      }
    } catch {
      toast.error('Action failed. Check Firestore rules.');
    } finally {
      setActionLoading(false);
    }
  }

  // If a store is selected, show its detail panel
  if (selected) {
    return (
      <VendorDetail
        store={selected}
        onBack={() => setSelected(null)}
        onAction={handleAction}
        actionLoading={actionLoading}
      />
    );
  }

  const filtered = filter === 'all' ? stores : stores.filter((s) => s.status === filter);

  const columns = [
    {
      key: 'name',
      header: 'Store',
      render: (s: Store) => (
        <div className="flex items-center gap-3">
          {s.logoUrl ? (
            <div className="w-8 h-8 border border-[#E5E5E5] overflow-hidden flex-shrink-0 relative">
              <Image src={s.logoUrl} alt={s.name} fill className="object-cover" />
            </div>
          ) : (
            <div className="w-8 h-8 border border-[#E5E5E5] bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
              <span className="text-[9px] font-bold text-[#AAAAAA]">
                {s.name.slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
          <div>
            <p className="font-bold text-[#0A0A0A]">{s.name}</p>
            <p className="text-[11px] text-[#737373]">{s.vendorEmail}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (s: Store) => <span className="text-[#737373]">{s.category}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s: Store) => <Badge variant={storeStatusBadge(s.status)}>{s.status}</Badge>,
    },
    {
      key: 'created',
      header: 'Applied',
      render: (s: Store) => <span className="text-[#737373]">{formatDate(s.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (s: Store) => (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSelected(s)}>
            View
          </Button>
          {s.status === 'pending' && (
            <Button
              size="sm"
              onClick={() => handleAction(s.id, 'approved')}
              loading={actionLoading}
            >
              Approve
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Vendor Management</h2>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center border border-[#E5E5E5] bg-white w-fit flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
              filter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {f}
            {f !== 'all' && (
              <span className="ml-1.5 opacity-60">
                ({stores.filter((s) => s.status === f).length})
              </span>
            )}
          </button>
        ))}
      </div>

      <Table
        columns={columns}
        data={filtered}
        loading={loading}
        emptyMessage={`No ${filter === 'all' ? '' : filter + ' '}vendors found.`}
      />
    </div>
  );
}
