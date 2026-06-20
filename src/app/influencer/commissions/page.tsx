'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencerCommissionsByInfluencer } from '../../../lib/firestore';
import { formatDate } from '../../../lib/firestore';
import type { InfluencerCommission, InfluencerCommissionStatus } from '../../../lib/types';
import toast from 'react-hot-toast';

type Filter = 'all' | InfluencerCommissionStatus;

const STATUS_COLORS: Record<string, string> = {
  pending:   'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  paid:      'bg-emerald-50 text-emerald-700 border-emerald-200',
  voided:    'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]',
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
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Commissions</h2>
      </div>

      {/* Summary stats */}
      {!loading && commissions.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Pending',   value: fmt(pending),   note: 'In hold period' },
            { label: 'Confirmed', value: fmt(confirmed), note: 'Awaiting payout' },
            { label: 'Paid',      value: fmt(paid),      note: 'Lifetime earned' },
          ].map((s) => (
            <div key={s.label} className="border border-[#E5E5E5] bg-white px-4 py-4">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-2">{s.label}</p>
              <p className="text-xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
              <p className="text-[10px] text-[#737373] mt-0.5">{s.note}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-0 border border-[#E5E5E5] bg-white w-fit overflow-x-auto">
        {(['all', 'pending', 'confirmed', 'paid', 'voided'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 whitespace-nowrap transition-colors ${
              filter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {f === 'all' ? `All (${commissions.length})` : f}
          </button>
        ))}
      </div>

      {/* Commission list */}
      {loading ? (
        <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center">
          <span className="w-5 h-5 border-2 border-[#0A0A0A] border-t-transparent animate-spin inline-block" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center">
          <p className="text-sm text-[#737373]">No {filter === 'all' ? '' : filter + ' '}commissions found.</p>
        </div>
      ) : (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          {filtered.map((c) => (
            <div key={c.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="text-sm font-bold text-[#0A0A0A]">{c.storeName}</p>
                    <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${STATUS_COLORS[c.status] ?? ''}`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#737373]">
                    {c.planId.charAt(0).toUpperCase() + c.planId.slice(1)} plan
                    {' · '}{formatDate(c.createdAt)}
                  </p>
                  <p className="text-[11px] text-[#737373] mt-0.5">
                    List price: {fmt(c.planListPrice)}
                    {c.discountAmount > 0 && ` · Discount: −${fmt(c.discountAmount)}`}
                    {' · '}Net paid: {fmt(c.netAmountPaid)}
                  </p>
                  {c.status === 'pending' && (
                    <p className="text-[10px] text-[#737373] mt-1">
                      Hold until: {c.holdUntil ? formatDate(c.holdUntil) : '—'}
                    </p>
                  )}
                  {c.paidAt && (
                    <p className="text-[10px] text-[#737373] mt-1">
                      Paid: {formatDate(c.paidAt)}
                    </p>
                  )}
                </div>

                <div className="text-right flex-shrink-0">
                  <p className="text-lg font-bold tracking-tighter text-[#0A0A0A]">{fmt(c.commissionAmount)}</p>
                  <p className="text-[10px] text-[#737373]">{Math.round(c.commissionRate * 100)}% rate</p>
                </div>
              </div>
            </div>
          ))}

          {/* Footer total */}
          {filtered.length > 0 && (
            <div className="px-5 py-3 bg-[#F5F5F5] flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                {filtered.length} record{filtered.length !== 1 ? 's' : ''} · {filter === 'all' ? 'All statuses' : filter}
              </p>
              <p className="text-sm font-bold text-[#0A0A0A]">Total: {fmt(total)}</p>
            </div>
          )}
        </div>
      )}

      {/* Payout info */}
      <div className="border border-[#E5E5E5] bg-white px-5 py-5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Payout Info</p>
        <div className="space-y-2 text-sm text-[#737373] leading-relaxed">
          <p><strong className="text-[#0A0A0A]">Pending</strong> — Commission is in a hold period. No refund has occurred yet.</p>
          <p><strong className="text-[#0A0A0A]">Confirmed</strong> — Hold period has elapsed. Your commission is approved and awaiting payment.</p>
          <p><strong className="text-[#0A0A0A]">Paid</strong> — Commission has been sent to your bank account.</p>
        </div>
        <p className="text-[11px] text-[#AAAAAA] mt-3">
          To update your bank details for payout, go to{' '}
          <a href="/influencer/settings" className="text-[#737373] underline">Settings</a>.
        </p>
      </div>
    </div>
  );
}
