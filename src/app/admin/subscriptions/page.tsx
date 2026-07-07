'use client';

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
      toast.success('Request approved — vendor plan updated');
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
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Subscriptions</h2>
      </div>

      {/* Stats */}
      {!storesLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label: 'Total Vendors', value: stores.length },
            ...DEFAULT_PLANS.map((p) => ({ label: p.name, value: planCounts[p.id] ?? 0 })),
          ].map((s) => (
            <div key={s.label} className="border border-[#E5E5E5] bg-white">
              <div className="px-4 py-3 border-b border-[#E5E5E5]">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
              </div>
              <div className="px-4 py-4">
                <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#E5E5E5]">
        {(['requests', 'vendors'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-3 text-[10px] font-bold uppercase tracking-widest border-b-2 transition-colors -mb-px ${
              tab === t ? 'border-black text-[#0A0A0A]' : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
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
          <div className="flex gap-0 border border-[#E5E5E5] bg-white w-fit overflow-x-auto">
            {(['all', 'pending', 'approved', 'rejected'] as RequestFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setReqFilter(f)}
                className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 whitespace-nowrap transition-colors ${
                  reqFilter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {reqLoading ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">Loading...</div>
          ) : filteredReqs.length === 0 ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">No requests found.</div>
          ) : (
            <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
              {filteredReqs.map((req) => (
                <div key={req.id} className="px-5 py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="text-sm font-bold text-[#0A0A0A]">{req.storeName}</p>
                        <Badge variant={STATUS_BADGE[req.status] ?? 'neutral'}>{req.status}</Badge>
                      </div>
                      <p className="text-[11px] text-[#737373]">{req.vendorEmail}</p>
                      <p className="text-[11px] text-[#737373] mt-0.5">
                        <span className="capitalize">{req.currentPlan}</span>
                        {' → '}
                        <span className="font-bold text-[#0A0A0A] capitalize">{req.requestedPlan}</span>
                        {req.billingPeriod && req.billingPeriod !== 'monthly' && (
                          <span className="text-[#7C3AED] font-bold"> · {periodDisplayName(req.billingPeriod as Parameters<typeof periodDisplayName>[0])}</span>
                        )}
                        {' · '}{req.amount}
                        {' · '}{formatDate(req.createdAt)}
                      </p>
                      {req.notes && (
                        <p className="text-[11px] text-[#737373] italic mt-1">Note: {req.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                      {/* Payment proof */}
                      {req.proofUrl && (
                        <a
                          href={req.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 border border-[#E5E5E5] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors"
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
                        placeholder="Optional note to vendor..."
                        value={noteId === req.id ? note : ''}
                        onFocus={() => setNoteId(req.id)}
                        onChange={(e) => { setNoteId(req.id); setNote(e.target.value); }}
                        className="flex-1 max-w-sm border border-[#E5E5E5] px-3 py-2 text-sm bg-white focus:outline-none focus:border-black"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Manage Vendors tab ────────────────────────────────────────────────── */}
      {tab === 'vendors' && (
        <div className="border border-[#E5E5E5] bg-white">
          {storesLoading ? (
            <div className="px-6 py-10 text-center text-sm text-[#737373]">Loading...</div>
          ) : stores.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#737373]">No approved vendors yet.</div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {stores.map((store) => {
                const changes = vendorChanges[store.id] ?? {};
                const currentPlan   = (changes.plan       ?? store.plan       ?? 'starter') as string;
                const currentStatus = (changes.planStatus ?? store.planStatus ?? 'active')  as string;
                const hasChanges    = !!vendorChanges[store.id];

                return (
                  <div key={store.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#0A0A0A] truncate">{store.name}</p>
                      <p className="text-[11px] text-[#737373]">{store.vendorEmail}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                      <Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>
                      <select
                        value={currentPlan}
                        onChange={(e) => setVendorChange(store.id, 'plan' as keyof Store, e.target.value)}
                        className="border border-[#E5E5E5] px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest bg-white text-[#0A0A0A] focus:outline-none focus:border-black"
                      >
                        {DEFAULT_PLANS.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <select
                        value={currentStatus}
                        onChange={(e) => setVendorChange(store.id, 'planStatus' as keyof Store, e.target.value)}
                        className={`border px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest bg-white focus:outline-none focus:border-black ${
                          currentStatus === 'active'    ? 'border-black text-black' :
                          currentStatus === 'overdue'   ? 'border-amber-400 text-amber-600' :
                          'border-red-300 text-red-600'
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
