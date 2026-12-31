'use client';

import { IconLayers, IconStorefront } from '../../../components/vendor/icons';
import Stats from '../../../components/dash/Stats';
import { useEffect, useState } from 'react';
import {
  getAllStores,
  updateStore,
  getSubscriptionRequests,
  updateSubscriptionRequest,
  creditReferralForPlan,
  creditInfluencerCommissionForPlan,
} from '../../../lib/firestore';
import type { Store, SubscriptionRequest } from '../../../lib/types';
import { periodDisplayName } from '../../../lib/billingPeriods';
import SubscriptionSwitch from './SubscriptionSwitch';
import { DEFAULT_PLANS } from '../../../lib/planDefaults';
import { sendEmail } from '../../../lib/sendEmail';
import Badge, { storeStatusBadge } from '../../../components/Badge';
import Button from '../../../components/Button';
import { formatDate } from '../../../lib/firestore';
import toast from 'react-hot-toast';
import Image from 'next/image';

type Tab = 'requests' | 'vendors';
type RequestFilter = 'all' | 'pending' | 'approved' | 'rejected';

const STATUS_BADGE: Record<string, 'warning' | 'active' | 'error' | 'neutral'> = {
  pending:  'warning',
  approved: 'active',
  rejected: 'error',
};

const PLAN_STATUS_LABELS = { active: 'Active', overdue: 'Overdue', cancelled: 'Cancelled' };

export default function AdminSubscriptionsPage() {
  const [tab, setTab] = useState<Tab>('requests');

  // ── Subscription requests ────────────────────────────────────────────────────
  const [requests, setRequests]     = useState<SubscriptionRequest[]>([]);
  const [reqLoading, setReqLoading] = useState(true);
  const [reqFilter, setReqFilter]   = useState<RequestFilter>('all');
  const [actionId, setActionId]     = useState<string | null>(null);
  const [noteId, setNoteId]         = useState<string | null>(null);
  const [note, setNote]             = useState('');

  // ── Vendor plan management ───────────────────────────────────────────────────
  const [stores, setStores]         = useState<Store[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [vendorChanges, setVendorChanges] = useState<Record<string, Partial<Store>>>({});
  const [savingId, setSavingId]     = useState<string | null>(null);

  useEffect(() => {
    getSubscriptionRequests().then((r) => { setRequests(r); setReqLoading(false); });
    getAllStores().then((s) => { setStores(s.filter((x) => x.status === 'approved')); setStoresLoading(false); });
  }, []);

  // ── Request actions ──────────────────────────────────────────────────────────

  async function approveRequest(req: SubscriptionRequest) {
    setActionId(req.id);
    try {
      await updateSubscriptionRequest(req.id, { status: 'approved', notes: note || undefined });
      await updateStore(req.storeId, { plan: req.requestedPlan, planStatus: 'active' });
      // Credit vendor-to-vendor referral commission and influencer commission
      const PLAN_AMOUNTS: Record<string, number> = { growth: 8999, premium: 15999 };
      if (PLAN_AMOUNTS[req.requestedPlan]) {
        const listPrice = PLAN_AMOUNTS[req.requestedPlan];
        // Bank transfers never have a promo discount (promo UI is Paystack-only)
        creditReferralForPlan(req.vendorId, req.storeName, req.requestedPlan, listPrice).catch(() => {});
        creditInfluencerCommissionForPlan(
          req.vendorId, req.vendorEmail, req.storeName, req.requestedPlan,
          listPrice, 0, req.id
        ).catch(() => {});
      }
      setRequests((prev) => prev.map((r) => r.id === req.id ? { ...r, status: 'approved' } : r));
      setStores((prev) => prev.map((s) => s.id === req.storeId ? { ...s, plan: req.requestedPlan, planStatus: 'active' } : s));
      setNoteId(null);
      setNote('');
      toast.success('Request approved, vendor plan updated');
      const planName = DEFAULT_PLANS.find((p) => p.id === req.requestedPlan)?.name ?? req.requestedPlan;
      sendEmail('vendor_plan_approved', {
        vendorEmail: req.vendorEmail,
        vendorName: req.storeName,
        storeName: req.storeName,
        planName,
      });
    } catch {
      toast.error('Failed to approve');
    } finally {
      setActionId(null);
    }
  }

  async function rejectRequest(req: SubscriptionRequest) {
    setActionId(req.id);
    try {
      await updateSubscriptionRequest(req.id, { status: 'rejected', notes: note || undefined });
      setRequests((prev) => prev.map((r) => r.id === req.id ? { ...r, status: 'rejected' } : r));
      setNoteId(null);
      setNote('');
      toast.success('Request rejected');
      const planName = DEFAULT_PLANS.find((p) => p.id === req.requestedPlan)?.name ?? req.requestedPlan;
      sendEmail('vendor_plan_rejected', {
        vendorEmail: req.vendorEmail,
        vendorName: req.storeName,
        storeName: req.storeName,
        planName,
        notes: note || undefined,
      });
    } catch {
      toast.error('Failed to reject');
    } finally {
      setActionId(null);
    }
  }

  // ── Vendor plan edit ─────────────────────────────────────────────────────────

  function setVendorChange(storeId: string, field: keyof Store, value: string) {
    setVendorChanges((prev) => ({ ...prev, [storeId]: { ...(prev[storeId] ?? {}), [field]: value } }));
  }

  async function saveVendorPlan(store: Store) {
    const changes = vendorChanges[store.id];
    if (!changes) return;
    setSavingId(store.id);
    try {
      await updateStore(store.id, changes as Partial<Store>);
      setStores((prev) => prev.map((s) => s.id === store.id ? { ...s, ...changes } : s));
      setVendorChanges((prev) => { const n = { ...prev }; delete n[store.id]; return n; });
      toast.success('Updated');
    } catch {
      toast.error('Failed to update');
    } finally {
      setSavingId(null);
    }
  }

  const filteredReqs = reqFilter === 'all' ? requests : requests.filter((r) => r.status === reqFilter);
  const planCounts   = DEFAULT_PLANS.reduce<Record<string, number>>((acc, p) => {
    acc[p.id] = stores.filter((s) => (s.plan ?? 'starter') === p.id).length;
    return acc;
  }, {});

  return (
    <div className="space-y-4 w-full">
      <div>
        <h1 className="kd-title">Subscriptions</h1>
      </div>

      <SubscriptionSwitch />

      {/* Stats */}
      {!storesLoading && (
        <Stats items={[
            { label: 'Total Vendors', value: stores.length, sub: 'With a live store', icon: <IconStorefront size={19} />, tone: 'violet' },
            ...DEFAULT_PLANS.map((p, i) => ({ label: p.name, value: planCounts[p.id] ?? 0, sub: 'On this plan', icon: <IconLayers size={19} />, tone: (['blue', 'green', 'amber', 'violet'] as const)[i % 4] })),
          ]} />
      )}

      {/* Tabs */}
      <div className="kd-tabrow flex border-b border-hairline">
        {(['requests', 'vendors'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-5 py-3 text-[0.8125rem] font-medium transition-colors ${
              tab === t ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t === 'requests' ? `Upgrade Requests${requests.filter((r) => r.status === 'pending').length > 0 ? ` (${requests.filter((r) => r.status === 'pending').length})` : ''}` : 'Manage Vendors'}
          </button>
        ))}
      </div>

      {/* ── Upgrade Requests tab ──────────────────────────────────────────────── */}
      {tab === 'requests' && (
        <div className="space-y-4">
          {/* Filter */}
          <div role="tablist" aria-label="Request status" className="ui-round inline-flex w-fit gap-1 overflow-x-auto rounded-full bg-soft p-1">
            {(['all', 'pending', 'approved', 'rejected'] as RequestFilter[]).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={reqFilter === f}
                onClick={() => setReqFilter(f)}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[0.75rem] font-medium capitalize transition-colors ${
                  reqFilter === f ? 'bg-ink text-page' : 'text-muted hover:text-ink'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {reqLoading ? (
            <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center text-sm text-muted">Loading...</div>
          ) : filteredReqs.length === 0 ? (
            <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center text-sm text-muted">No requests found.</div>
          ) : (
            <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
              {filteredReqs.map((req) => (
                <div key={req.id} className="kd-said">
                  <i>{req.storeName.slice(0, 1)}</i>
                  <div className="space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-ink">{req.storeName}</p>
                        <Badge variant={STATUS_BADGE[req.status] ?? 'neutral'}>{req.status}</Badge>
                      </div>
                      <p className="text-[0.8125rem] text-muted">{req.vendorEmail}</p>
                      <p className="mt-0.5 text-[0.8125rem] text-muted">
                        <span className="capitalize">{req.currentPlan}</span>
                        {' → '}
                        <span className="font-medium capitalize text-ink">{req.requestedPlan}</span>
                        {req.billingPeriod && req.billingPeriod !== 'monthly' && (
                          <span className="font-medium text-accent-strong"> · {periodDisplayName(req.billingPeriod as Parameters<typeof periodDisplayName>[0])}</span>
                        )}
                        {' · '}{req.amount}
                        {' · '}{formatDate(req.createdAt)}
                      </p>
                      {req.notes && (
                        <p className="mt-1 text-[0.8125rem] italic text-muted">Note: {req.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                      {/* Payment proof */}
                      {req.proofUrl && (
                        <a
                          href={req.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-1.5 text-[0.75rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                          </svg>
                          View Proof
                        </a>
                      )}

                      {req.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => approveRequest(req)}
                            loading={actionId === req.id}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => rejectRequest(req)}
                            loading={actionId === req.id}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Note input for pending */}
                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Optional note to vendor"
                        value={noteId === req.id ? note : ''}
                        onFocus={() => setNoteId(req.id)}
                        onChange={(e) => { setNoteId(req.id); setNote(e.target.value); }}
                        className="max-w-sm flex-1 rounded-ui border border-hairline bg-page px-3 py-2 text-sm focus:border-ink focus:outline-none"
                      />
                    </div>
                  )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Manage Vendors tab ────────────────────────────────────────────────── */}
      {tab === 'vendors' && (
        <div className="rounded-ui border border-hairline bg-page">
          {storesLoading ? (
            <div className="px-6 py-10 text-center text-sm text-muted">Loading...</div>
          ) : stores.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted">No approved vendors yet.</div>
          ) : (
            <div className="divide-y divide-hairline">
              {stores.map((store) => {
                const changes = vendorChanges[store.id] ?? {};
                const currentPlan   = (changes.plan       ?? store.plan       ?? 'starter') as string;
                const currentStatus = (changes.planStatus ?? store.planStatus ?? 'active')  as string;
                const hasChanges    = !!vendorChanges[store.id];

                return (
                  <div key={store.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <span className="kd-letter-tile">{store.name.slice(0, 1)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{store.name}</p>
                      <p className="text-[0.8125rem] text-muted">{store.vendorEmail}</p>
                    </div>
                    <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                      <Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>
                      <select
                        value={currentPlan}
                        onChange={(e) => setVendorChange(store.id, 'plan' as keyof Store, e.target.value)}
                        className="rounded-ui border border-hairline bg-page px-2.5 py-1.5 text-[0.75rem] font-medium capitalize text-ink focus:border-ink focus:outline-none"
                      >
                        {DEFAULT_PLANS.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <select
                        value={currentStatus}
                        onChange={(e) => setVendorChange(store.id, 'planStatus' as keyof Store, e.target.value)}
                        className={`rounded-ui border bg-page px-2.5 py-1.5 text-[0.75rem] font-medium focus:border-ink focus:outline-none ${
                          currentStatus === 'active'    ? 'border-ink text-ink' :
                          currentStatus === 'overdue'   ? 'border-warning/60 text-warning-strong' :
                          'border-danger/45 text-danger-strong'
                        }`}
                      >
                        {Object.entries(PLAN_STATUS_LABELS).map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                      <Button size="sm" onClick={() => saveVendorPlan(store)} loading={savingId === store.id} disabled={!hasChanges}>
                        Save
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
