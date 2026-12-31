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
import { CallButton, Facts, MailButton, ViewHead } from '../../../components/dash/View';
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

  return (
    <div className="space-y-4">
      <ViewHead
        back="Vendors"
        onBack={onBack}
        eyebrow={`Applied ${formatDate(store.createdAt)}`}
        title={store.name}
        sub={store.vendorEmail}
        picture={store.logoUrl}
        cover={store.bannerUrl}
        tags={<Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>}
      >
        {store.status === 'pending' && <Button onClick={() => confirm('approved')} loading={actionLoading}>Approve Store</Button>}
        {store.status === 'suspended' && <Button onClick={() => confirm('reinstated')} loading={actionLoading}>Reinstate Store</Button>}
        {store.status === 'approved' && (
          <a href={`/${store.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md"><span className="btn-label">Visit store</span></a>
        )}
        <MailButton email={store.vendorEmail} />
        <CallButton phone={store.contactPhone} />
        {store.registrationDocUrl && (
          <a href={store.registrationDocUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-md"><span className="btn-label">View Document</span></a>
        )}
        {store.status === 'approved' && <Button variant="destructive" onClick={() => confirm('suspended')} loading={actionLoading}>Suspend Store</Button>}
        <Button variant="destructive" onClick={() => confirm('deleted')} loading={actionLoading}>Delete Store</Button>
      </ViewHead>

      <div className="kd-two">
        <Facts
          title="Store"
          rows={[
            ['Category', store.category],
            ['About', store.description || 'Not given'],
            ['Email', store.contactEmail],
            ['Phone', store.contactPhone || 'Not given'],
            ['Address', store.address || 'Not given'],
            ['Tax ID / RC', store.taxId || 'Not given'],
            ['Last changed', formatDate(store.updatedAt)],
          ]}
        />
        <Facts
          title="Vendor"
          rows={[
            ['Name', vendor?.displayName ?? 'Not given'],
            ['Email', store.vendorEmail],
            ['Vendor UID', store.vendorId],
            ['Payments', [store.enableBankTransfer && 'Bank transfer', store.enableOnlinePayments && 'Online'].filter(Boolean).join(', ') || 'None set up'],
            ['Document', store.registrationDocUrl ? 'Sent' : 'Not sent'],
          ]}
        />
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
        <h1 className="kd-title">Vendor Management</h1>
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
