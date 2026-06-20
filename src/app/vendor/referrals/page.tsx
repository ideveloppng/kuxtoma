'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  ensureReferralCode,
  getReferralsByVendor,
  getReferralWithdrawalsByVendor,
  createReferralWithdrawal,
} from '../../../lib/firestore';
import type { Store, Referral, ReferralWithdrawal } from '../../../lib/types';
import { formatDate, formatCurrency } from '../../../lib/firestore';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';
import Link from 'next/link';

const MIN_WITHDRAWAL = 10000;
const COMMISSION_RATE = 0.15;
const PLAN_LABELS: Record<string, string> = { growth: 'Growth', premium: 'Premium' };

const WITHDRAWAL_STATUS_STYLES: Record<string, string> = {
  pending:  'bg-amber-100 text-amber-700',
  paid:     'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E5E5E5] hover:border-black text-[#737373] hover:text-[#0A0A0A] transition-colors text-[10px] font-bold uppercase tracking-widest"
    >
      {copied ? (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
      ) : (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
      )}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export default function VendorReferralsPage() {
  const { user, profile } = useAuth();

  const [store, setStore]             = useState<Store | null>(null);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [referrals, setReferrals]     = useState<Referral[]>([]);
  const [withdrawals, setWithdrawals] = useState<ReferralWithdrawal[]>([]);
  const [balance, setBalance]         = useState(0);
  const [loading, setLoading]         = useState(true);

  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [withdrawForm, setWithdrawForm] = useState({
    amount: '', bankName: '', bankAccountNumber: '', bankAccountName: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user || !profile) return;
    async function load() {
      const [s, code, refs, wds] = await Promise.all([
        getStoreByVendorId(user!.uid),
        ensureReferralCode(user!.uid),
        getReferralsByVendor(user!.uid),
        getReferralWithdrawalsByVendor(user!.uid),
      ]);
      setStore(s);
      setReferralCode(code);
      setReferrals(refs);
      setWithdrawals(wds);
      setBalance(profile?.referralBalance ?? 0);
      setLoading(false);
    }
    load();
  }, [user, profile]);

  const referralLink = referralCode
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/vendor/register?ref=${referralCode}`
    : '';

  const totalEarned   = referrals.reduce((sum, r) => sum + r.commission, 0);
  const pendingPayout = withdrawals.filter((w) => w.status === 'pending').reduce((sum, w) => sum + w.amount, 0);
  const canWithdraw   = balance >= MIN_WITHDRAWAL && pendingPayout === 0;

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !store) return;
    const amount = parseInt(withdrawForm.amount.replace(/[^0-9]/g, ''), 10);
    if (isNaN(amount) || amount < MIN_WITHDRAWAL) {
      toast.error(`Minimum withdrawal is ${formatCurrency(MIN_WITHDRAWAL)}`);
      return;
    }
    if (amount > balance) {
      toast.error('Amount exceeds your available balance');
      return;
    }
    if (!withdrawForm.bankName.trim() || !withdrawForm.bankAccountNumber.trim() || !withdrawForm.bankAccountName.trim()) {
      toast.error('Please fill in all bank details');
      return;
    }
    setSubmitting(true);
    try {
      await createReferralWithdrawal({
        vendorId:           user.uid,
        vendorEmail:        profile?.email ?? '',
        storeName:          store.name,
        amount,
        bankName:           withdrawForm.bankName.trim(),
        bankAccountNumber:  withdrawForm.bankAccountNumber.trim(),
        bankAccountName:    withdrawForm.bankAccountName.trim(),
        status:             'pending',
      });
      toast.success('Withdrawal request submitted. We will process it within 48 hours.');
      setWithdrawForm({ amount: '', bankName: '', bankAccountNumber: '', bankAccountName: '' });
      setShowWithdrawForm(false);
      // Refresh withdrawals list
      setWithdrawals(await getReferralWithdrawalsByVendor(user.uid));
    } catch {
      toast.error('Failed to submit withdrawal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Referrals</h2>
        <p className="text-sm text-[#737373] mt-1">
          Earn {Math.round(COMMISSION_RATE * 100)}% commission every time a vendor you refer upgrades to Growth or Premium.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: 'Available Balance', value: formatCurrency(balance), highlight: true },
          { label: 'Total Earned',      value: formatCurrency(totalEarned) },
          { label: 'Vendors Referred',  value: referrals.length },
        ].map((s) => (
          <div key={s.label} className={`border bg-white ${s.highlight ? 'border-black' : 'border-[#E5E5E5]'}`}>
            <div className={`px-5 py-3 border-b ${s.highlight ? 'border-black' : 'border-[#E5E5E5]'}`}>
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
            </div>
            <div className="px-5 py-4">
              <p className={`text-xl font-bold tracking-tighter ${s.highlight ? 'text-[#0A0A0A]' : 'text-[#0A0A0A]'}`}>
                {s.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Referral link */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Your Referral Link</p>
        </div>
        <div className="px-5 py-5 space-y-3">
          <p className="text-[11px] text-[#737373] leading-relaxed">
            Share this link. When a vendor signs up through it and upgrades to Growth (₦8,999/mo) or Premium
            (₦15,999/mo), you earn {Math.round(COMMISSION_RATE * 100)}% of the plan price.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <code className="flex-1 border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-3 text-[11px] text-[#0A0A0A] font-mono break-all">
              {referralLink}
            </code>
            <CopyButton text={referralLink} />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">Growth Commission</p>
              <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(Math.round(8999 * COMMISSION_RATE))}</p>
            </div>
            <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">Premium Commission</p>
              <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(Math.round(15999 * COMMISSION_RATE))}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Withdraw / Use for plan */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Use Your Balance</p>
          <p className="text-sm font-bold">{formatCurrency(balance)}</p>
        </div>
        <div className="px-5 py-5 space-y-3">
          {balance < MIN_WITHDRAWAL && (
            <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-3">
              <p className="text-[11px] text-[#737373]">
                You need at least <strong>{formatCurrency(MIN_WITHDRAWAL)}</strong> to withdraw.
                You currently have <strong>{formatCurrency(balance)}</strong>.
              </p>
              <div className="mt-2 h-1.5 bg-[#E5E5E5] rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${Math.min(100, (balance / MIN_WITHDRAWAL) * 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-[#AAAAAA] mt-1">
                {formatCurrency(Math.max(0, MIN_WITHDRAWAL - balance))} more to go
              </p>
            </div>
          )}

          {pendingPayout > 0 && (
            <div className="border border-amber-400 bg-amber-50 px-4 py-3">
              <p className="text-[11px] text-amber-700">
                You have a pending withdrawal of <strong>{formatCurrency(pendingPayout)}</strong>. Wait for it to be processed before requesting another.
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => setShowWithdrawForm((v) => !v)}
              disabled={!canWithdraw}
              className="flex-1 border border-[#0A0A0A] text-[#0A0A0A] py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors disabled:border-[#E5E5E5] disabled:text-[#CCCCCC] disabled:cursor-not-allowed"
            >
              Withdraw Cash
            </button>
            <Link
              href="/vendor/plan"
              className="flex-1 bg-black text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors text-center"
            >
              Use for Plan Upgrade →
            </Link>
          </div>

          {showWithdrawForm && (
            <form onSubmit={handleWithdraw} className="border border-[#E5E5E5] p-5 space-y-4 mt-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Withdrawal Request</p>
              <Input
                label="Amount (NGN)"
                placeholder={`Min ₦${MIN_WITHDRAWAL.toLocaleString('en-NG')}`}
                value={withdrawForm.amount}
                onChange={(e) => setWithdrawForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
              <Input
                label="Bank Name"
                placeholder="e.g. Access Bank"
                value={withdrawForm.bankName}
                onChange={(e) => setWithdrawForm((p) => ({ ...p, bankName: e.target.value }))}
                required
              />
              <Input
                label="Account Number"
                placeholder="0123456789"
                value={withdrawForm.bankAccountNumber}
                onChange={(e) => setWithdrawForm((p) => ({ ...p, bankAccountNumber: e.target.value }))}
                required
              />
              <Input
                label="Account Name"
                placeholder="Jane Doe"
                value={withdrawForm.bankAccountName}
                onChange={(e) => setWithdrawForm((p) => ({ ...p, bankAccountName: e.target.value }))}
                required
              />
              <div className="flex gap-3">
                <Button type="submit" loading={submitting}>Submit Request</Button>
                <button
                  type="button"
                  onClick={() => setShowWithdrawForm(false)}
                  className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Referral history */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Commission History</p>
        </div>
        {referrals.length === 0 ? (
          <div className="px-5 py-8 text-sm text-center text-[#737373]">
            No commissions earned yet. Share your referral link to get started.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {referrals.map((r) => (
              <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#0A0A0A]">{r.referredStoreName}</p>
                  <p className="text-[11px] text-[#737373]">
                    Upgraded to {PLAN_LABELS[r.planId] ?? r.planId} · {formatDate(r.createdAt)}
                  </p>
                </div>
                <p className="text-sm font-bold text-green-700">+{formatCurrency(r.commission)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Withdrawal history */}
      {withdrawals.length > 0 && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Withdrawal History</p>
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {withdrawals.map((w) => (
              <div key={w.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(w.amount)}</p>
                  <p className="text-[11px] text-[#737373]">{w.bankName} · {w.bankAccountNumber} · {formatDate(w.createdAt)}</p>
                </div>
                <span className={`px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${WITHDRAWAL_STATUS_STYLES[w.status] ?? 'bg-[#F5F5F5] text-[#737373]'}`}>
                  {w.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
