'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { getInfluencerCommissionsByInfluencer, getInfluencer } from '../../lib/firestore';
import type { InfluencerCommission, Influencer } from '../../lib/types';
import { formatDate } from '../../lib/firestore';
import toast from 'react-hot-toast';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

const STATUS_COLORS: Record<string, string> = {
  pending:   'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  paid:      'bg-emerald-50 text-emerald-700 border-emerald-200',
  voided:    'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]',
};

function fmt(n: number) {
  return `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 0 })}`;
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border border-[#E5E5E5] bg-white">
      <div className="px-4 py-3 border-b border-[#E5E5E5]">
        <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{label}</p>
      </div>
      <div className="px-4 py-4">
        <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{value}</p>
        {sub && <p className="text-[10px] text-[#737373] mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function InfluencerDashboardPage() {
  const { user } = useAuth();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [commissions, setCommissions] = useState<InfluencerCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getInfluencer(user.uid),
      getInfluencerCommissionsByInfluencer(user.uid),
    ]).then(([inf, comms]) => {
      setInfluencer(inf);
      setCommissions(comms);
    }).catch(() => {
      toast.error('Failed to load dashboard data.');
    }).finally(() => setLoading(false));
  }, [user]);

  function copyToClipboard(text: string, type: 'code' | 'link') {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  // Compute stats from commissions
  const pending   = commissions.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0);
  const confirmed = commissions.filter((c) => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);
  const paid      = commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);
  const uniqueStores = new Set(commissions.map((c) => c.vendorId)).size;

  const referralCode = influencer?.referralCode ?? '';
  const referralLink = `${BASE_URL}/vendor/register?ref=${referralCode}`;
  const recent = commissions.slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="w-5 h-5 border-2 border-[#0A0A0A] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Dashboard</h2>
      </div>

      {/* Referral link card */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Your Referral Link</p>
          <p className="text-[12px] text-[#737373] mt-0.5">Share this link with vendors. You earn a commission when they subscribe to a paid plan.</p>
        </div>
        <div className="px-5 py-4 space-y-3">
          {/* Referral code */}
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-[#F5F5F5] border border-[#E5E5E5] px-4 py-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-1">Referral Code</p>
              <p className="font-mono text-lg font-bold text-[#0A0A0A] tracking-widest">{referralCode || '—'}</p>
            </div>
            <button
              onClick={() => copyToClipboard(referralCode, 'code')}
              disabled={!referralCode}
              className="flex-shrink-0 border border-[#E5E5E5] px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors disabled:opacity-40 flex items-center gap-1.5"
            >
              {copied === 'code' ? (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  Copied
                </>
              ) : (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>

          {/* Referral link */}
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-[#F5F5F5] border border-[#E5E5E5] px-4 py-3 min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Sign-Up Link</p>
              <p className="text-[11px] text-[#0A0A0A] font-mono truncate">{referralLink}</p>
            </div>
            <button
              onClick={() => copyToClipboard(referralLink, 'link')}
              disabled={!referralCode}
              className="flex-shrink-0 border border-[#E5E5E5] px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors disabled:opacity-40 flex items-center gap-1.5"
            >
              {copied === 'link' ? (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  Copied
                </>
              ) : (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Pending" value={fmt(pending)} sub="In hold period" />
        <StatCard label="Confirmed" value={fmt(confirmed)} sub="Ready for payout" />
        <StatCard label="Lifetime Paid" value={fmt(paid)} />
        <StatCard label="Referred Stores" value={String(uniqueStores)} sub="Subscribed vendors" />
      </div>

      {/* Recent commissions */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Recent Commissions</p>
          <Link href="/influencer/commissions" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
            View All →
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#737373]">No commissions yet.</p>
            <p className="text-[11px] text-[#AAAAAA] mt-1">Share your referral link with vendors to get started.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {recent.map((c) => (
              <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0A0A0A] truncate">{c.storeName}</p>
                  <p className="text-[11px] text-[#737373] mt-0.5">
                    {c.planId.charAt(0).toUpperCase() + c.planId.slice(1)} plan · {formatDate(c.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${STATUS_COLORS[c.status] ?? ''}`}>
                    {c.status}
                  </span>
                  <p className="text-sm font-bold text-[#0A0A0A]">{fmt(c.commissionAmount)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* How it works */}
      {commissions.length === 0 && (
        <div className="border border-[#E5E5E5] bg-white px-5 py-6">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">How It Works</p>
          <div className="space-y-3">
            {[
              { step: '01', text: 'Share your referral code or link with potential vendors.' },
              { step: '02', text: 'When a vendor signs up using your code and subscribes to a paid plan, you earn a commission.' },
              { step: '03', text: 'Commissions are held for a short period, then confirmed and paid out to your bank account.' },
            ].map(({ step, text }) => (
              <div key={step} className="flex items-start gap-4">
                <span className="text-[11px] font-bold text-[#737373] flex-shrink-0 w-6">{step}</span>
                <p className="text-sm text-[#737373] leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
