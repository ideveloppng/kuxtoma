'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencer, updateInfluencer } from '../../../lib/firestore';
import type { Influencer } from '../../../lib/types';
import toast from 'react-hot-toast';
import PageLoader from '../../../components/PageLoader';

export default function InfluencerSettingsPage() {
  const { user, profile } = useAuth();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Bank details form
  const [bankName, setBankName]               = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');

  useEffect(() => {
    if (!user) return;
    getInfluencer(user.uid)
      .then((inf) => {
        setInfluencer(inf);
        if (inf) {
          setBankName(inf.bankName ?? '');
          setBankAccountNumber(inf.bankAccountNumber ?? '');
          setBankAccountName(inf.bankAccountName ?? '');
        }
      })
      .catch(() => toast.error('Failed to load profile.'))
      .finally(() => setLoading(false));
  }, [user]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await updateInfluencer(user.uid, {
        bankName:          bankName.trim() || undefined,
        bankAccountNumber: bankAccountNumber.trim() || undefined,
        bankAccountName:   bankAccountName.trim() || undefined,
      });
      setInfluencer((prev) => prev ? {
        ...prev,
        bankName:          bankName.trim() || undefined,
        bankAccountNumber: bankAccountNumber.trim() || undefined,
        bankAccountName:   bankAccountName.trim() || undefined,
      } : prev);
      toast.success('Settings saved.');
    } catch {
      toast.error('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <PageLoader />
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full max-w-lg">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">Settings</h2>
      </div>

      {/* Account info (read-only) */}
      <div className="border border-hairline bg-page">
        <div className="px-5 py-4 border-b border-hairline">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Account</p>
        </div>
        <div className="px-5 py-4 space-y-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Name</p>
            <p className="text-sm text-ink">{profile?.displayName ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Email</p>
            <p className="text-sm text-ink">{profile?.email ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Referral Code</p>
            <p className="font-mono text-sm font-bold text-ink">{influencer?.referralCode ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Status</p>
            <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${
              influencer?.status === 'active'
                ? 'bg-success/10 text-success-strong border-success/30'
                : 'bg-soft text-muted border-hairline'
            }`}>
              {influencer?.status ?? '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Bank details form */}
      <form onSubmit={handleSave} className="border border-hairline bg-page">
        <div className="px-5 py-4 border-b border-hairline">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Payout Bank Details</p>
          <p className="text-[11px] text-muted mt-0.5">These details are used to process commission payouts.</p>
        </div>

        <div className="px-5 py-5 space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Bank Name</label>
            <input
              type="text"
              placeholder="e.g. Access Bank, GTBank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Account Number</label>
            <input
              type="text"
              placeholder="10-digit account number"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              maxLength={10}
              className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Account Name</label>
            <input
              type="text"
              placeholder="Name on the bank account"
              value={bankAccountName}
              onChange={(e) => setBankAccountName(e.target.value)}
              className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-hairline">
          <button
            type="submit"
            disabled={saving}
            className="bg-accent text-white px-8 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center gap-2"
          >
            {saving && <span className="w-3 h-3 border-2 border-page border-t-transparent animate-spin" />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Help */}
      <div className="border border-hairline bg-soft px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-2">Need Help?</p>
        <p className="text-sm text-muted leading-relaxed">
          Contact us if you have questions about your commissions or payout process.
        </p>
      </div>
    </div>
  );
}
