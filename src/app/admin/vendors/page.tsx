'use client';

import { IconBan, IconCheck, IconClock, IconStorefront } from '../../../components/vendor/icons';
import ListBar, { matches } from '../../../components/dash/ListBar';
import Stats from '../../../components/dash/Stats';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { subscribeToAllStores, updateStore, deleteStore, getUser } from '../../../lib/firestore';
import type { Store, UserProfile } from '../../../lib/types';
import { TableSkeleton } from '../../../components/Skeleton';
import EmptyState from '../../../components/EmptyState';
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
  const [query, setQuery]               = useState('');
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

  const filtered = stores.filter((s) => (filter === 'all' || s.status === filter) && matches(query, s.name, s.vendorEmail, s.category));
  const count = (status: Filter) => stores.filter((s) => s.status === status).length;

  return (
    <div className="w-full space-y-4">
      <h1 className="kd-title">Vendor Management</h1>

      <Stats
        items={[
          { label: 'Vendors', value: stores.length, sub: 'All stores', icon: <IconStorefront size={19} />, tone: 'violet' },
          { label: 'Waiting', value: count('pending'), sub: 'Need your approval', icon: <IconClock size={19} />, tone: 'amber' },
          { label: 'Approved', value: count('approved'), sub: 'Open for business', icon: <IconCheck size={19} />, tone: 'green' },
          { label: 'Closed', value: count('suspended') + count('rejected'), sub: 'Suspended or rejected', icon: <IconBan size={19} />, tone: 'blue' },
        ]}
      />

      <ListBar
        label="Vendor status"
        tabs={FILTERS.map((f) => ({ id: f, label: f, count: f === 'all' ? stores.length : count(f) }))}
        value={filter}
        onPick={setFilter}
        query={query}
        onQuery={setQuery}
        placeholder="Find a vendor"
      />

      {loading ? <TableSkeleton rows={5} /> : filtered.length === 0 ? (
        <div className="table-wrap ui-round"><EmptyState title={query ? 'No vendor matches that.' : `No ${filter === 'all' ? '' : filter + ' '}vendors found.`} /></div>
      ) : (
        <section className="kd-card">
          <div className="kd-rows is-list">
            {filtered.map((s) => (
              <div key={s.id}>
                <button type="button" onClick={() => setSelected(s)}>
                  <i>{s.logoUrl ? <Image src={s.logoUrl} alt="" fill sizes="56px" /> : s.name.slice(0, 1)}</i>
                  <span><b>{s.name}</b><small>{s.vendorEmail}</small></span>
                  <span className="is-extra"><b>{s.category}</b><small>Category</small></span>
                  <span className="is-extra"><b>{formatDate(s.createdAt)}</b><small>Applied</small></span>
                  <span className="is-sum"><Badge variant={storeStatusBadge(s.status)}>{s.status}</Badge></span>
                  {s.status !== 'pending' && <em>View</em>}
                </button>
                {s.status === 'pending' && <Button size="sm" onClick={() => handleAction(s.id, 'approved')} loading={actionLoading}>Approve</Button>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
