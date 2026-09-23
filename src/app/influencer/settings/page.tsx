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
    <div className="w-full max-w-lg space-y-6">
      <div>
        <p className="field-label mb-1">Partner Portal</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Settings</h2>
      </div>

      {/* Account info (read-only) */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label">Account</p>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div>
            <p className="field-label mb-1">Name</p>
            <p className="text-sm text-ink">{profile?.displayName ?? '—'}</p>
          </div>
          <div>
            <p className="field-label mb-1">Email</p>
            <p className="text-sm text-ink">{profile?.email ?? '—'}</p>
          </div>
          <div>
            <p className="field-label mb-1">Referral Code</p>
            <p className="font-mono text-sm font-medium text-ink">{influencer?.referralCode ?? '—'}</p>
          </div>
          <div>
            <p className="field-label mb-1">Status</p>
            <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium ${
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
      <form onSubmit={handleSave} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label">Payout Bank Details</p>
          <p className="mt-0.5 text-[0.75rem] text-muted">These details are used to process commission payouts.</p>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="flex flex-col gap-1.5">
            <label className="field-label text-ink">Bank Name</label>
            <input
              type="text"
              placeholder="e.g. Access Bank, GTBank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="field-label text-ink">Account Number</label>
            <input
              type="text"
              placeholder="10-digit account number"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              maxLength={10}
              className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 font-mono text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="field-label text-ink">Account Name</label>
            <input
              type="text"
              placeholder="Name on the bank account"
              value={bankAccountName}
              onChange={(e) => setBankAccountName(e.target.value)}
              className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-hairline px-5 py-4">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-full bg-ink px-8 py-3 text-[0.75rem] font-medium text-page transition-colors hover:opacity-90 disabled:opacity-40"
          >
            {saving && <span className="h-3 w-3 animate-spin border-2 border-page border-t-transparent" />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Help */}
      <div className="rounded-ui border border-hairline bg-soft px-5 py-4">
        <p className="field-label mb-2">Need Help?</p>
        <p className="text-sm leading-relaxed text-muted">
          Contact us if you have questions about your commissions or payout process.
        </p>
      </div>
    </div>
  );
}
