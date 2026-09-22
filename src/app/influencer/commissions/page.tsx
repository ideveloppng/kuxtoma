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
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">Commissions</h2>
      </div>

      {/* Summary stats */}
      {!loading && commissions.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Pending',   value: fmt(pending),   note: 'In hold period' },
            { label: 'Confirmed', value: fmt(confirmed), note: 'Awaiting payout' },
            { label: 'Paid',      value: fmt(paid),      note: 'Lifetime earned' },
          ].map((s) => (
            <div key={s.label} className="border border-hairline bg-page px-4 py-4">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted mb-2">{s.label}</p>
              <p className="text-xl font-bold tracking-tighter text-ink">{s.value}</p>
              <p className="text-[10px] text-muted mt-0.5">{s.note}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-0 border border-hairline bg-page w-fit overflow-x-auto">
        {(['all', 'pending', 'confirmed', 'paid', 'voided'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border-r border-hairline last:border-r-0 whitespace-nowrap transition-colors ${
              filter === f ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            {f === 'all' ? `All (${commissions.length})` : f}
          </button>
        ))}
      </div>

      {/* Commission list */}
      {loading ? (
        <div className="border border-hairline bg-page px-6 py-10 flex items-center justify-center">
          <PageLoader />
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-hairline bg-page px-6 py-10 text-center">
          <p className="text-sm text-muted">No {filter === 'all' ? '' : filter + ' '}commissions found.</p>
        </div>
      ) : (
        <div className="border border-hairline bg-page divide-y divide-hairline">
          {filtered.map((c) => (
            <div key={c.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="text-sm font-bold text-ink">{c.storeName}</p>
                    <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${STATUS_COLORS[c.status] ?? ''}`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted">
                    {c.planId.charAt(0).toUpperCase() + c.planId.slice(1)} plan
                    {' · '}{formatDate(c.createdAt)}
                  </p>
                  <p className="text-[11px] text-muted mt-0.5">
                    List price: {fmt(c.planListPrice)}
                    {c.discountAmount > 0 && ` · Discount: −${fmt(c.discountAmount)}`}
                    {' · '}Net paid: {fmt(c.netAmountPaid)}
                  </p>
                  {c.status === 'pending' && (
                    <p className="text-[10px] text-muted mt-1">
                      Hold until: {c.holdUntil ? formatDate(c.holdUntil) : '—'}
                    </p>
                  )}
                  {c.paidAt && (
                    <p className="text-[10px] text-muted mt-1">
                      Paid: {formatDate(c.paidAt)}
                    </p>
                  )}
                </div>

                <div className="text-right flex-shrink-0">
                  <p className="text-lg font-bold tracking-tighter text-ink">{fmt(c.commissionAmount)}</p>
                  <p className="text-[10px] text-muted">{Math.round(c.commissionRate * 100)}% rate</p>
                </div>
              </div>
            </div>
          ))}

          {/* Footer total */}
          {filtered.length > 0 && (
            <div className="px-5 py-3 bg-soft flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
                {filtered.length} record{filtered.length !== 1 ? 's' : ''} · {filter === 'all' ? 'All statuses' : filter}
              </p>
              <p className="text-sm font-bold text-ink">Total: {fmt(total)}</p>
            </div>
          )}
        </div>
      )}

      {/* Payout info */}
      <div className="border border-hairline bg-page px-5 py-5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-3">Payout Info</p>
        <div className="space-y-2 text-sm text-muted leading-relaxed">
          <p><strong className="text-ink">Pending</strong> — Commission is in a hold period. No refund has occurred yet.</p>
          <p><strong className="text-ink">Confirmed</strong> — Hold period has elapsed. Your commission is approved and awaiting payment.</p>
          <p><strong className="text-ink">Paid</strong> — Commission has been sent to your bank account.</p>
        </div>
        <p className="text-[11px] text-muted mt-3">
          To update your bank details for payout, go to{' '}
          <a href="/influencer/settings" className="text-muted underline">Settings</a>.
        </p>
      </div>
    </div>
  );
}
