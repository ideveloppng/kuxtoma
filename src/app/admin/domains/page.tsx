'use client';
import { useEffect, useState } from 'react';
import { getStoresWithCustomDomains } from '../../../lib/firestore';
import type { Store } from '../../../lib/types';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';

type DomainStatus = Store['customDomainStatus'];

const STATUS_BADGE: Record<NonNullable<DomainStatus>, { label: string; cls: string }> = {
  pending:      { label: 'Pending',      cls: 'bg-warning/15 text-warning-strong border-warning/30' },
  configuring:  { label: 'DNS Pending',  cls: 'bg-accent/15 text-accent-strong border-accent/30' },
  active:       { label: 'Active',       cls: 'bg-success/15 text-success-strong border-success/30' },
  failed:       { label: 'Failed',       cls: 'bg-danger/15 text-danger-strong border-danger/30' },
};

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
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ storeId: store.id }),
      });
      const json = await res.json() as { success?: boolean; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to activate'); return; }
      setStores((prev) => prev.map((s) => s.id === store.id ? { ...s, customDomainStatus: 'configuring' } : s));
      toast.success(`${store.customDomain} registered with Vercel — DNS instructions emailed to vendor`);
    } catch { toast.error('Request failed'); } finally { setWorking1(store.id, false); }
  }

  async function checkStatus(store: Store) {
    setWorking1(store.id, true);
    try {
      const res = await fetch('/api/admin/domain/check', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ storeId: store.id }),
      });
      const json = await res.json() as { success?: boolean; verified?: boolean; status?: string; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Check failed'); return; }
      if (json.verified) {
        setStores((prev) => prev.map((s) => s.id === store.id ? { ...s, customDomainStatus: 'active' } : s));
        toast.success(`${store.customDomain} is live!`);
      } else {
        toast(`${store.customDomain} — DNS not propagated yet. Try again later.`, { icon: '⏳' });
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
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ storeId: store.id, isAdmin: true }),
      });
      const json = await res.json() as { success?: boolean; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to remove'); return; }
      setStores((prev) => prev.filter((s) => s.id !== store.id));
      toast.success('Domain removed');
    } catch { toast.error('Request failed'); } finally { setWorking1(store.id, false); }
  }

  if (loading) return <div className="text-sm text-muted">Loading…</div>;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">System</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">Custom Domains</h2>
        <p className="text-[11px] text-muted mt-1">Premium vendor domains — activate, monitor, and remove.</p>
      </div>

      {stores.length === 0 ? (
        <div className="border border-hairline bg-page px-6 py-10 text-center">
          <p className="text-sm text-muted">No custom domain requests yet.</p>
        </div>
      ) : (
        <div className="border border-hairline bg-page divide-y divide-hairline">
          {/* Header */}
          <div className="grid grid-cols-[1fr_180px_120px_120px_180px] gap-4 px-6 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Store / Vendor</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Domain</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Type</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Status</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Actions</p>
          </div>

          {stores.map((store) => {
            const busy        = !!working[store.id];
            const status      = store.customDomainStatus ?? 'pending';
            const badge       = STATUS_BADGE[status];
            const isSpecial   = store.customDomainRequestType === 'special';

            return (
              <div key={store.id} className="grid grid-cols-[1fr_180px_120px_120px_180px] gap-4 px-6 py-4 items-center">
                {/* Store info */}
                <div>
                  <p className="text-sm font-bold text-ink">{store.name}</p>
                  <p className="text-[11px] text-muted">{store.vendorEmail}</p>
                </div>

                {/* Domain */}
                <p className="text-[12px] font-mono text-ink break-all">{store.customDomain}</p>

                {/* Request type */}
                <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 border inline-block ${isSpecial ? 'bg-warning/10 text-warning-strong border-warning/30' : 'bg-soft text-muted border-hairline'}`}>
                  {isSpecial ? 'Special' : 'Standard'}
                </span>

                {/* Status badge */}
                <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 border inline-block ${badge.cls}`}>
                  {badge.label}
                </span>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  {status === 'pending' && (
                    <button
                      disabled={busy}
                      onClick={() => activate(store)}
                      className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 bg-ink text-page hover:opacity-80 disabled:opacity-40 transition-opacity"
                    >
                      {busy ? 'Activating…' : 'Activate'}
                    </button>
                  )}

                  {(status === 'configuring' || status === 'failed') && (
                    <button
                      disabled={busy}
                      onClick={() => checkStatus(store)}
                      className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 border border-ink text-ink hover:bg-ink hover:text-page disabled:opacity-40 transition-colors"
                    >
                      {busy ? 'Checking…' : 'Check Status'}
                    </button>
                  )}

                  {status === 'active' && (
                    <a
                      href={`https://${store.customDomain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 border border-hairline text-muted hover:border-ink hover:text-ink transition-colors"
                    >
                      Visit
                    </a>
                  )}

                  <button
                    disabled={busy}
                    onClick={() => remove(store)}
                    className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 text-danger-strong hover:underline disabled:opacity-40"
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
