'use client';
import Stats from '../../../components/dash/Stats';
import { IconCheck, IconClock, IconGlobe, IconSettings } from '../../../components/vendor/icons';
import { useEffect, useState } from 'react';
import { getStoresWithCustomDomains } from '../../../lib/firestore';
import type { Store } from '../../../lib/types';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';
import { auth } from '../../../../config/firebase';

type DomainStatus = Store['customDomainStatus'];

const STATUS_BADGE: Record<NonNullable<DomainStatus>, { label: string; cls: string }> = {
  pending:      { label: 'Pending',      cls: 'bg-warning/15 text-warning-strong border-warning/30' },
  configuring:  { label: 'DNS Pending',  cls: 'bg-accent/15 text-accent-strong border-accent/30' },
  active:       { label: 'Active',       cls: 'bg-success/15 text-success-strong border-success/30' },
  failed:       { label: 'Failed',       cls: 'bg-danger/15 text-danger-strong border-danger/30' },
};

/** The server only answers a signed-in admin, so every request carries the sign-in. */
async function signedHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser?.getIdToken() ?? ''}` };
}

export default function AdminDomainsPage() {
  const [stores, setStores]     = useState<Store[]>([]);
  const [loading, setLoading]   = useState(true);
  const [working, setWorking]   = useState<Record<string, boolean>>({});
  const confirmDialog = useConfirm();

  useEffect(() => {
    getStoresWithCustomDomains().then((s) => { setStores(s); setLoading(false); });
  }, []);

  function setWorking1(storeId: string, val: boolean) {
    setWorking((prev) => ({ ...prev, [storeId]: val }));
  }

  async function activate(store: Store) {
    setWorking1(store.id, true);
    try {
      const res = await fetch('/api/admin/domain/activate', {
        method:  'POST',
        headers: await signedHeaders(),
        body:    JSON.stringify({ storeId: store.id }),
      });
      const json = await res.json() as { success?: boolean; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to activate'); return; }
      setStores((prev) => prev.map((s) => s.id === store.id ? { ...s, customDomainStatus: 'configuring' } : s));
      toast.success(`${store.customDomain} registered with Vercel, DNS instructions emailed to vendor`);
    } catch { toast.error('Request failed'); } finally { setWorking1(store.id, false); }
  }

  async function checkStatus(store: Store) {
    setWorking1(store.id, true);
    try {
      const res = await fetch('/api/admin/domain/check', {
        method:  'POST',
        headers: await signedHeaders(),
        body:    JSON.stringify({ storeId: store.id }),
      });
      const json = await res.json() as { success?: boolean; verified?: boolean; status?: string; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Check failed'); return; }
      if (json.verified) {
        setStores((prev) => prev.map((s) => s.id === store.id ? { ...s, customDomainStatus: 'active' } : s));
        toast.success(`${store.customDomain} is live!`);
      } else {
        toast(`${store.customDomain}, DNS not propagated yet. Try again later.`, { icon: '⏳' });
      }
    } catch { toast.error('Request failed'); } finally { setWorking1(store.id, false); }
  }

  async function remove(store: Store) {
    const ok = await confirmDialog({
      title: 'Remove Domain',
      message: `Remove ${store.customDomain} from ${store.name}? This will also delete it from Vercel.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    setWorking1(store.id, true);
    try {
      const res = await fetch('/api/domain/remove', {
        method:  'DELETE',
        headers: await signedHeaders(),
        body:    JSON.stringify({ storeId: store.id, isAdmin: true }),
      });
      const json = await res.json() as { success?: boolean; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to remove'); return; }
      setStores((prev) => prev.filter((s) => s.id !== store.id));
      toast.success('Domain removed');
    } catch { toast.error('Request failed'); } finally { setWorking1(store.id, false); }
  }

  if (loading) return <div className="text-sm text-muted">Loading…</div>;

  const count = (status: string) => stores.filter((s) => (s.customDomainStatus ?? 'pending') === status).length;

  return (
    <div className="w-full space-y-4">
      <div>
        <h1 className="kd-title">Custom Domains</h1>
        <p className="mt-1 text-[0.8125rem] text-muted">Premium vendor domains, activate, monitor, and remove.</p>
      </div>

      <Stats
        items={[
          { label: 'Domains', value: stores.length, sub: 'Asked for so far', icon: <IconGlobe size={19} />, tone: 'violet' },
          { label: 'Live', value: count('active'), sub: 'Working now', icon: <IconCheck size={19} />, tone: 'green' },
          { label: 'Waiting', value: count('pending'), sub: 'Need you to activate', icon: <IconClock size={19} />, tone: 'amber' },
          { label: 'Being set up', value: count('configuring') + count('failed'), sub: count('failed') ? `${count('failed')} failed` : 'Not live yet', icon: <IconSettings size={19} />, tone: 'blue' },
        ]}
      />

      {stores.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center">
          <p className="text-sm text-muted">No custom domain requests yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
          {/* Header */}
          <div className="hidden grid-cols-[1fr_1fr_110px_120px_230px] gap-4 px-6 py-3 xl:grid">
            <p className="field-label">Store / Vendor</p>
            <p className="field-label">Domain</p>
            <p className="field-label">Type</p>
            <p className="field-label">Status</p>
            <p className="field-label">Actions</p>
          </div>

          {stores.map((store) => {
            const busy        = !!working[store.id];
            const status      = store.customDomainStatus ?? 'pending';
            const badge       = STATUS_BADGE[status];
            const isSpecial   = store.customDomainRequestType === 'special';

            return (
              <div key={store.id} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-6 py-4 xl:grid-cols-[1fr_1fr_110px_120px_230px] xl:grid xl:gap-4">
                {/* Store info */}
                <div className="w-full xl:w-auto">
                  <p className="text-sm font-medium text-ink">{store.name}</p>
                  <p className="text-[0.8125rem] text-muted">{store.vendorEmail}</p>
                </div>

                {/* Domain */}
                <p className="w-full break-all font-mono text-ink xl:w-auto">{store.customDomain}</p>

                {/* Request type */}
                <span className={`justify-self-start rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium ${isSpecial ? 'bg-warning/10 text-warning-strong border-warning/30' : 'bg-soft text-muted border-hairline'}`}>
                  {isSpecial ? 'Special' : 'Standard'}
                </span>

                {/* Status badge */}
                <span className={`justify-self-start rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium ${badge.cls}`}>
                  {badge.label}
                </span>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  {status === 'pending' && (
                    <button
                      disabled={busy}
                      onClick={() => activate(store)}
                      className="rounded-full bg-ink px-3.5 py-1.5 text-[0.75rem] font-medium text-page transition-opacity hover:opacity-80 disabled:opacity-40"
                    >
                      {busy ? 'Activating…' : 'Activate'}
                    </button>
                  )}

                  {(status === 'configuring' || status === 'failed') && (
                    <button
                      disabled={busy}
                      onClick={() => checkStatus(store)}
                      className="rounded-full border border-ink px-3.5 py-1.5 text-[0.75rem] font-medium text-ink transition-colors hover:bg-ink hover:text-page disabled:opacity-40"
                    >
                      {busy ? 'Checking…' : 'Check Status'}
                    </button>
                  )}

                  {status === 'active' && (
                    <a
                      href={`https://${store.customDomain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-hairline px-3.5 py-1.5 text-[0.75rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
                    >
                      Visit
                    </a>
                  )}

                  <button
                    disabled={busy}
                    onClick={() => remove(store)}
                    className="rounded-full border border-danger/30 px-3.5 py-1.5 text-[0.75rem] font-medium text-danger-strong disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
