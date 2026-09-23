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
import { useConfirm } from '../../../components/ConfirmProvider';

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
  onAction: (storeId: string, action: 'approved' | 'suspended' | 'reinstated' | 'deleted') => Promise<void>;
  actionLoading: boolean;
}) {
  const [vendor, setVendor] = useState<UserProfile | null>(null);
  const confirmDialog = useConfirm();

  useEffect(() => {
    getUser(store.vendorId).then(setVendor).catch(() => {});
  }, [store.vendorId]);

  async function confirm(action: 'approved' | 'suspended' | 'reinstated' | 'deleted') {
    if (action === 'deleted') {
      const ok = await confirmDialog({
        title: 'Delete Vendor',
        message: `Permanently delete "${store.name}" and all its data? This cannot be undone.`,
        confirmLabel: 'Delete',
        destructive: true,
      });
      if (!ok) return;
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
    <div className="max-w-4xl space-y-6">
      {/* Back + heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <button
            onClick={onBack}
            className="link-draw mb-3 text-[0.8125rem] text-muted"
          >
            Back to Vendors
          </button>
          <h2 className="text-2xl font-medium tracking-tight text-ink">
            {store.name}
          </h2>
          <p className="mt-0.5 text-sm text-muted">{store.vendorEmail}</p>
        </div>
        <Badge variant={storeStatusBadge(store.status)} className="self-start sm:self-auto">
          {store.status}
        </Badge>
      </div>

      {/* Logo + banner preview */}
      {(store.logoUrl || store.bannerUrl) && (
        <div className="border border-hairline bg-page overflow-hidden">
          {store.bannerUrl && (
            <div className="relative h-32 w-full bg-soft">
              <Image src={store.bannerUrl} alt="Banner" fill className="object-cover" />
            </div>
          )}
          {store.logoUrl && (
            <div className="flex items-center gap-3 border-t border-hairline px-5 py-4">
              <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-ui border border-hairline">
                <Image src={store.logoUrl} alt="Logo" fill className="object-cover" />
              </div>
              <p className="field-label">Store Logo</p>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Store info */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Store Details</p>
          </div>
          <div className="divide-y divide-hairline">
            {INFO_ROWS.map(({ label, value }) => (
              <div key={label} className="flex items-start justify-between gap-4 px-5 py-3">
                <p className="field-label mt-0.5 flex-shrink-0">
                  {label}
                </p>
                <p className="break-all text-right text-sm text-ink">{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Vendor info + docs */}
        <div className="space-y-4">
          <div className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-5 py-4">
              <p className="field-label text-ink">Vendor Details</p>
            </div>
            <div className="divide-y divide-hairline">
              {VENDOR_ROWS.map(({ label, value }) => (
                <div key={label} className="flex items-start justify-between gap-4 px-5 py-3">
                  <p className="field-label mt-0.5 flex-shrink-0">
                    {label}
                  </p>
                  <p className="break-all text-right text-sm text-ink">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Registration document */}
          {store.registrationDocUrl && (
            <div className="border border-hairline bg-page">
              <div className="px-5 py-4 border-b border-hairline">
                <p className="field-label text-ink">Registration Document</p>
              </div>
              <div className="px-5 py-4">
                <a href={store.registrationDocUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  <span className="btn-label">View Document</span>
                </a>
              </div>
            </div>
          )}

          {/* Payment config summary */}
          <div className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-5 py-4">
              <p className="field-label text-ink">Payment Methods</p>
            </div>
            <div className="px-5 py-4 flex items-center gap-3">
              {store.enableBankTransfer && (
                <Badge variant="neutral">Bank Transfer</Badge>
              )}
              {store.enableOnlinePayments && (
                <Badge variant="neutral">Online Payments</Badge>
              )}
              {!store.enableBankTransfer && !store.enableOnlinePayments && (
                <p className="text-sm text-muted">None configured</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Action bar */}
      <div className="rounded-ui border border-hairline bg-page px-5 py-5">
        <p className="field-label mb-4">Actions</p>
        <div className="flex flex-wrap items-center gap-3">
          {store.status === 'pending' && (
            <Button onClick={() => confirm('approved')} loading={actionLoading}>
              Approve Store
            </Button>
          )}

          {store.status === 'approved' && (
            <Button variant="destructive" onClick={() => confirm('suspended')} loading={actionLoading}>
              Suspend Store
            </Button>
          )}

          {store.status === 'suspended' && (
            <Button onClick={() => confirm('reinstated')} loading={actionLoading}>
              Reinstate Store
            </Button>
          )}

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
          <p className="mt-4 text-[0.8125rem] text-muted">
            Store is live at{' '}
            <a
              href={`/${store.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-ink hover:underline"
            >
              /{store.slug}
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
  const [filter, setFilter]             = useState<Filter>('all');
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
    action: 'approved' | 'suspended' | 'reinstated' | 'deleted'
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
        const target = stores.find((s) => s.id === storeId);
        if (target) {
          if (status === 'approved') {
            sendEmail('store_approved', { vendorName: target.name, vendorEmail: target.vendorEmail, storeName: target.name, storeSlug: target.slug });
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
            <div className="relative h-8 w-8 flex-shrink-0 overflow-hidden rounded-ui border border-hairline">
              <Image src={s.logoUrl} alt={s.name} fill className="object-cover" />
            </div>
          ) : (
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-ui border border-hairline bg-soft">
              <span className="text-[0.6875rem] font-medium text-muted">
                {s.name.slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
          <div>
            <p className="font-medium text-ink">{s.name}</p>
            <p className="text-[0.8125rem] text-muted">{s.vendorEmail}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (s: Store) => <span className="text-muted">{s.category}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s: Store) => <Badge variant={storeStatusBadge(s.status)}>{s.status}</Badge>,
    },
    {
      key: 'created',
      header: 'Applied',
      render: (s: Store) => <span className="text-muted">{formatDate(s.createdAt)}</span>,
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
            <Button size="sm" onClick={() => handleAction(s.id, 'approved')} loading={actionLoading}>
              Approve
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <p className="field-label mb-1">Admin</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Vendor Management</h2>
      </div>

      {/* Filter tabs */}
      <div role="tablist" aria-label="Vendor status" className="ui-round inline-flex w-fit flex-wrap gap-1 rounded-full bg-soft p-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-[0.75rem] font-medium capitalize transition-colors ${
              filter === f ? 'bg-ink text-page' : 'text-muted hover:text-ink'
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
