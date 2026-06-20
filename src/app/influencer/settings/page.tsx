'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencer, updateInfluencer } from '../../../lib/firestore';
import type { Influencer } from '../../../lib/types';
import toast from 'react-hot-toast';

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
        <span className="w-5 h-5 border-2 border-[#0A0A0A] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full max-w-lg">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Settings</h2>
      </div>

      {/* Account info (read-only) */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Account</p>
        </div>
        <div className="px-5 py-4 space-y-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Name</p>
            <p className="text-sm text-[#0A0A0A]">{profile?.displayName ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Email</p>
            <p className="text-sm text-[#0A0A0A]">{profile?.email ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Referral Code</p>
            <p className="font-mono text-sm font-bold text-[#0A0A0A]">{influencer?.referralCode ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Status</p>
            <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${
              influencer?.status === 'active'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]'
            }`}>
              {influencer?.status ?? '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Bank details form */}
      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Payout Bank Details</p>
          <p className="text-[11px] text-[#737373] mt-0.5">These details are used to process commission payouts.</p>
        </div>

        <div className="px-5 py-5 space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Bank Name</label>
            <input
              type="text"
              placeholder="e.g. Access Bank, GTBank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Account Number</label>
            <input
              type="text"
              placeholder="10-digit account number"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              maxLength={10}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Account Name</label>
            <input
              type="text"
              placeholder="Name on the bank account"
              value={bankAccountName}
              onChange={(e) => setBankAccountName(e.target.value)}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black"
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#E5E5E5]">
          <button
            type="submit"
            disabled={saving}
            className="bg-accent text-white px-8 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center gap-2"
          >
            {saving && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Help */}
      <div className="border border-[#E5E5E5] bg-[#F5F5F5] px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Need Help?</p>
        <p className="text-sm text-[#737373] leading-relaxed">
          Contact us if you have questions about your commissions or payout process.
        </p>
      </div>
    </div>
  );
}
