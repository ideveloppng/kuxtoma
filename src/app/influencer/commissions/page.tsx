'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencerCommissionsByInfluencer } from '../../../lib/firestore';
import { formatDate } from '../../../lib/firestore';
import type { InfluencerCommission, InfluencerCommissionStatus } from '../../../lib/types';
import toast from 'react-hot-toast';
import PageLoader from '../../../components/PageLoader';

type Filter = 'all' | InfluencerCommissionStatus;

const STATUS_COLORS: Record<string, string> = {
  pending:   'bg-warning/10 text-warning-strong border-warning/30',
  confirmed: 'bg-accent/10 text-accent-strong border-accent/30',
  paid:      'bg-success/10 text-success-strong border-success/30',
  voided:    'bg-soft text-muted border-hairline',
};

function fmt(n: number) {
  return `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 0 })}`;
}

export default function InfluencerCommissionsPage() {
  const { user } = useAuth();
  const [commissions, setCommissions] = useState<InfluencerCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    if (!user) return;
    getInfluencerCommissionsByInfluencer(user.uid)
      .then(setCommissions)
      .catch(() => toast.error('Failed to load commissions.'))
      .finally(() => setLoading(false));
  }, [user]);

  const filtered = filter === 'all' ? commissions : commissions.filter((c) => c.status === filter);

  // Totals for current filter
  const total   = filtered.reduce((s, c) => s + c.commissionAmount, 0);

  // Aggregate stats (always all commissions)
  const pending   = commissions.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0);
  const confirmed = commissions.filter((c) => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);
  const paid      = commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="field-label mb-1">Partner Portal</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Commissions</h2>
      </div>

      {/* Summary stats */}
      {!loading && commissions.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Pending',   value: fmt(pending),   note: 'In hold period' },
            { label: 'Confirmed', value: fmt(confirmed), note: 'Awaiting payout' },
            { label: 'Paid',      value: fmt(paid),      note: 'Lifetime earned' },
          ].map((s) => (
            <div key={s.label} className="rounded-ui border border-hairline bg-page px-4 py-4">
              <p className="field-label mb-2">{s.label}</p>
              <p className="text-xl font-medium tracking-tight tnum text-ink">{s.value}</p>
              <p className="mt-0.5 text-[0.75rem] text-muted">{s.note}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filter tabs */}
      <div role="tablist" aria-label="Filter commissions" className="ui-round inline-flex w-full gap-1 overflow-x-auto rounded-full bg-soft p-1 sm:w-fit">
        {(['all', 'pending', 'confirmed', 'paid', 'voided'] as Filter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[0.75rem] font-medium capitalize transition-colors ${
              filter === f ? 'bg-ink text-page' : 'text-muted hover:text-ink'
            }`}
          >
            {f === 'all' ? `All (${commissions.length})` : f}
          </button>
        ))}
      </div>

      {/* Commission list */}
      {loading ? (
        <div className="flex items-center justify-center rounded-ui border border-hairline bg-page px-6 py-10">
          <PageLoader />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-6 py-10 text-center">
          <p className="text-sm text-muted">No {filter === 'all' ? '' : filter + ' '}commissions found.</p>
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
          {filtered.map((c) => (
            <div key={c.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-ink">{c.storeName}</p>
                    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium ${STATUS_COLORS[c.status] ?? ''}`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-[0.75rem] text-muted">
                    {c.planId.charAt(0).toUpperCase() + c.planId.slice(1)} plan
                    {' · '}{formatDate(c.createdAt)}
                  </p>
                  <p className="mt-0.5 text-[0.75rem] text-muted">
                    List price: {fmt(c.planListPrice)}
                    {c.discountAmount > 0 && ` · Discount: −${fmt(c.discountAmount)}`}
                    {' · '}Net paid: {fmt(c.netAmountPaid)}
                  </p>
                  {c.status === 'pending' && (
                    <p className="mt-1 text-[0.75rem] text-muted">
                      Hold until: {c.holdUntil ? formatDate(c.holdUntil) : '—'}
                    </p>
                  )}
                  {c.paidAt && (
                    <p className="mt-1 text-[0.75rem] text-muted">
                      Paid: {formatDate(c.paidAt)}
                    </p>
                  )}
                </div>

                <div className="flex-shrink-0 text-right">
                  <p className="text-lg font-medium tracking-tight tnum text-ink">{fmt(c.commissionAmount)}</p>
                  <p className="text-[0.75rem] tnum text-muted">{Math.round(c.commissionRate * 100)}% rate</p>
                </div>
              </div>
            </div>
          ))}

          {/* Footer total */}
          {filtered.length > 0 && (
            <div className="flex items-center justify-between bg-soft px-5 py-3">
              <p className="field-label">
                {filtered.length} record{filtered.length !== 1 ? 's' : ''} · {filter === 'all' ? 'All statuses' : filter}
              </p>
              <p className="text-sm font-medium tnum text-ink">Total: {fmt(total)}</p>
            </div>
          )}
        </div>
      )}

      {/* Payout info */}
      <div className="rounded-ui border border-hairline bg-page px-5 py-5">
        <p className="field-label mb-3">Payout Info</p>
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p><strong className="font-medium text-ink">Pending:</strong> Commission is in a hold period. No refund has occurred yet.</p>
          <p><strong className="font-medium text-ink">Confirmed:</strong> Hold period has elapsed. Your commission is approved and awaiting payment.</p>
          <p><strong className="font-medium text-ink">Paid:</strong> Commission has been sent to your bank account.</p>
        </div>
        <p className="mt-3 text-[0.75rem] text-muted">
          To update your bank details for payout, go to{' '}
          <a href="/influencer/settings" className="link-draw text-muted">Settings</a>.
        </p>
      </div>
    </div>
  );
}
