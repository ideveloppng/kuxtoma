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
  pending:  'bg-warning/15 text-warning-strong',
  paid:     'bg-success/15 text-success-strong',
  rejected: 'bg-danger/15 text-danger-strong',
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
    <div className="w-full space-y-6">
      <div>
        <p className="field-label mb-1">Admin</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Referral Withdrawals</h2>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Pending',  value: withdrawals.filter((w) => w.status === 'pending').length,  color: 'text-warning-strong' },
          { label: 'Paid Out', value: formatCurrency(withdrawals.filter((w) => w.status === 'paid').reduce((s, w) => s + w.amount, 0)), color: 'text-success-strong' },
          { label: 'Total Requests', value: withdrawals.length, color: 'text-ink' },
        ].map((s) => (
          <div key={s.label} className="rounded-ui border border-hairline bg-page px-5 py-4">
            <p className="field-label mb-1">{s.label}</p>
            <p className={`text-xl font-medium tracking-tight tnum ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div role="tablist" aria-label="Withdrawal status" className="ui-round inline-flex w-fit flex-wrap gap-1 rounded-full bg-soft p-1">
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
                ({withdrawals.filter((w) => w.status === f).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-sm text-muted">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-10 text-center text-sm text-muted">
          No {filter === 'all' ? '' : filter} withdrawal requests.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((w) => (
            <div key={w.id} className="rounded-ui border border-hairline bg-page">
              <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
                <div>
                  <div className="mb-1 flex items-center gap-3">
                    <p className="text-sm font-medium text-ink">{w.storeName}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${STATUS_STYLES[w.status] ?? 'bg-soft text-muted'}`}>
                      {w.status}
                    </span>
                  </div>
                  <p className="text-[0.8125rem] text-muted">{w.vendorEmail} · Requested {formatDate(w.createdAt)}</p>
                </div>
                <p className="flex-shrink-0 text-lg font-medium tnum text-ink">{formatCurrency(w.amount)}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 border-b border-hairline px-5 py-4 sm:grid-cols-3">
                {[
                  { label: 'Bank',           value: w.bankName },
                  { label: 'Account Number', value: w.bankAccountNumber },
                  { label: 'Account Name',   value: w.bankAccountName },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="field-label mb-0.5">{label}</p>
                    <p className="font-mono text-sm font-medium text-ink">{value}</p>
                  </div>
                ))}
              </div>

              {w.status === 'pending' && (
                <div className="flex flex-col items-start gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Optional note (e.g. transfer reference)"
                    value={noteMap[w.id] ?? ''}
                    onChange={(e) => setNoteMap((p) => ({ ...p, [w.id]: e.target.value }))}
                    className="flex-1 rounded-ui border border-hairline bg-soft px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                  <div className="flex flex-shrink-0 gap-2">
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
                <div className="border-t border-hairline px-5 py-3">
                  <p className="field-label mb-0.5">Note</p>
                  <p className="text-sm text-ink">{w.notes}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
