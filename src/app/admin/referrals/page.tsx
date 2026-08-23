'use client';

import { useEffect, useState } from 'react';
import {
  getReferralWithdrawals,
  updateReferralWithdrawal,
  deductReferralBalance,
} from '../../../lib/firestore';
import type { ReferralWithdrawal } from '../../../lib/types';
import { formatDate, formatCurrency } from '../../../lib/firestore';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';

type Filter = 'all' | 'pending' | 'paid' | 'rejected';

const STATUS_STYLES: Record<string, string> = {
  pending:  'bg-amber-100 text-amber-700',
  paid:     'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

export default function AdminReferralsPage() {
  const [withdrawals, setWithdrawals] = useState<ReferralWithdrawal[]>([]);
  const [loading, setLoading]         = useState(true);
  const [filter, setFilter]           = useState<Filter>('pending');
  const [actionId, setActionId]       = useState<string | null>(null);
  const [noteMap, setNoteMap]         = useState<Record<string, string>>({});
  const confirmDialog = useConfirm();

  useEffect(() => {
    getReferralWithdrawals().then((w) => { setWithdrawals(w); setLoading(false); });
  }, []);

  const filtered = filter === 'all' ? withdrawals : withdrawals.filter((w) => w.status === filter);

  async function markPaid(w: ReferralWithdrawal) {
    setActionId(w.id);
    try {
      await updateReferralWithdrawal(w.id, { status: 'paid', notes: noteMap[w.id] || undefined });
      // Deduct from vendor's referral balance
      await deductReferralBalance(w.vendorId, w.amount);
      setWithdrawals((prev) => prev.map((x) => x.id === w.id ? { ...x, status: 'paid' } : x));
      toast.success('Withdrawal marked as paid and balance deducted');
    } catch {
      toast.error('Failed to update withdrawal');
    } finally {
      setActionId(null);
    }
  }

  async function reject(w: ReferralWithdrawal) {
    const ok = await confirmDialog({ title: 'Reject Withdrawal', message: `Reject this ₦${w.amount.toLocaleString('en-NG')} withdrawal request from ${w.storeName}?`, confirmLabel: 'Reject', destructive: true });
    if (!ok) return;
    setActionId(w.id);
    try {
      await updateReferralWithdrawal(w.id, { status: 'rejected', notes: noteMap[w.id] || undefined });
      setWithdrawals((prev) => prev.map((x) => x.id === w.id ? { ...x, status: 'rejected' } : x));
      toast.success('Withdrawal rejected');
    } catch {
      toast.error('Failed to reject withdrawal');
    } finally {
      setActionId(null);
    }
  }

  const FILTERS: Filter[] = ['all', 'pending', 'paid', 'rejected'];

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Referral Withdrawals</h2>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Pending',  value: withdrawals.filter((w) => w.status === 'pending').length,  color: 'text-amber-600' },
          { label: 'Paid Out', value: formatCurrency(withdrawals.filter((w) => w.status === 'paid').reduce((s, w) => s + w.amount, 0)), color: 'text-green-700' },
          { label: 'Total Requests', value: withdrawals.length, color: 'text-[#0A0A0A]' },
        ].map((s) => (
          <div key={s.label} className="border border-[#E5E5E5] bg-white px-5 py-4">
            <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-1">{s.label}</p>
            <p className={`text-xl font-bold tracking-tighter ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center border border-[#E5E5E5] bg-white w-fit flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
              filter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {f}
            {f !== 'all' && (
              <span className="ml-1.5 opacity-60">
                ({withdrawals.filter((w) => w.status === f).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-sm text-[#737373]">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-10 text-center text-sm text-[#737373]">
          No {filter === 'all' ? '' : filter} withdrawal requests.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((w) => (
            <div key={w.id} className="border border-[#E5E5E5] bg-white">
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <p className="text-sm font-bold text-[#0A0A0A]">{w.storeName}</p>
                    <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${STATUS_STYLES[w.status] ?? 'bg-[#F5F5F5] text-[#737373]'}`}>
                      {w.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#737373]">{w.vendorEmail} · Requested {formatDate(w.createdAt)}</p>
                </div>
                <p className="text-lg font-bold text-[#0A0A0A] flex-shrink-0">{formatCurrency(w.amount)}</p>
              </div>

              <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-3 gap-3 border-b border-[#E5E5E5]">
                {[
                  { label: 'Bank',           value: w.bankName },
                  { label: 'Account Number', value: w.bankAccountNumber },
                  { label: 'Account Name',   value: w.bankAccountName },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">{label}</p>
                    <p className="text-sm font-bold text-[#0A0A0A] font-mono">{value}</p>
                  </div>
                ))}
              </div>

              {w.status === 'pending' && (
                <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <input
                    type="text"
                    placeholder="Optional note (e.g. transfer reference)"
                    value={noteMap[w.id] ?? ''}
                    onChange={(e) => setNoteMap((p) => ({ ...p, [w.id]: e.target.value }))}
                    className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm bg-[#F9F9F9] text-[#0A0A0A] focus:outline-none focus:border-black"
                  />
                  <div className="flex gap-2 flex-shrink-0">
                    <Button
                      size="sm"
                      onClick={() => markPaid(w)}
                      loading={actionId === w.id}
                    >
                      Mark as Paid
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => reject(w)}
                      loading={actionId === w.id}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              )}

              {w.notes && w.status !== 'pending' && (
                <div className="px-5 py-3 border-t border-[#E5E5E5]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">Note</p>
                  <p className="text-sm text-[#0A0A0A]">{w.notes}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
