'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { getInfluencerCommissionsByInfluencer, getInfluencer } from '../../lib/firestore';
import type { InfluencerCommission, Influencer } from '../../lib/types';
import { formatDate } from '../../lib/firestore';
import { sendEmail } from '../../lib/sendEmail';
import toast from 'react-hot-toast';
import PageLoader from '../../components/PageLoader';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  pending:   'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  paid:      'bg-emerald-50 text-emerald-700 border-emerald-200',
  voided:    'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]',
};

function fmt(n: number) {
  return `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 0 })}`;
}

function getLast6Months(): string[] {
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

function shortMonth(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en', { month: 'short' });
}

function getTier(paid: number) {
  if (paid >= 200000) return { label: 'Platinum', fg: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200', nextLabel: null,        nextAt: 0 };
  if (paid >= 50000)  return { label: 'Gold',     fg: 'text-amber-600',  bg: 'bg-amber-50',  border: 'border-amber-200',  nextLabel: 'Platinum', nextAt: 200000 };
  if (paid >= 10000)  return { label: 'Silver',   fg: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200',   nextLabel: 'Gold',     nextAt: 50000  };
  return { label: 'Bronze', fg: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', nextLabel: 'Silver', nextAt: 10000 };
}

// ─── Share platforms ──────────────────────────────────────────────────────────

type SharePlatform = {
  name: string;
  bg: string;
  icon: React.ReactNode;
  href?: (url: string, text: string) => string;
  copyOnly?: boolean;
};

const SHARE_PLATFORMS = (url: string, text: string): (SharePlatform & { action: string })[] => [
  {
    name: 'WhatsApp',
    bg: '#25D366',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
    ),
    action: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  },
  {
    name: 'Telegram',
    bg: '#229ED9',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
      </svg>
    ),
    action: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
  },
  {
    name: 'Twitter / X',
    bg: '#000000',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="18" height="18">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.735-8.835L1.254 2.25H8.08l4.253 5.622 5.912-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
    ),
    action: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
  },
  {
    name: 'Facebook',
    bg: '#1877F2',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
      </svg>
    ),
    action: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    name: 'LinkedIn',
    bg: '#0A66C2',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
      </svg>
    ),
    action: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
  },
  {
    name: 'Reddit',
    bg: '#FF4500',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
        <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
      </svg>
    ),
    action: `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`,
  },
  {
    name: 'Email',
    bg: '#6B7280',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" width="20" height="20">
        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
        <polyline points="22,6 12,13 2,6"/>
      </svg>
    ),
    action: `mailto:?subject=${encodeURIComponent('Join Kuxtoma as a vendor')}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
  },
  {
    name: 'Instagram',
    bg: '#E1306C',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
      </svg>
    ),
    copyOnly: true,
    action: url,
  },
  {
    name: 'TikTok',
    bg: '#010101',
    icon: (
      <svg viewBox="0 0 24 24" fill="white" width="18" height="18">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.28 6.28 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.79 1.54V6.79a4.85 4.85 0 01-1.02-.1z"/>
      </svg>
    ),
    copyOnly: true,
    action: url,
  },
  {
    name: 'Snapchat',
    bg: '#FFFC00',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20">
        <path fill="#000" d="M12.206.793c.99 0 4.347.276 5.93 3.821.529 1.193.403 3.219.342 4.49l-.003.06c-.022.426-.045.872.015 1.166.76-.063 1.607-.407 2.062-.726.116-.082.245-.18.392-.18.245 0 .483.165.483.38 0 1.083-1.673 2.052-2.388 2.313a.37.37 0 00-.218.354c.045.395.395 2.22 2.716 2.596.224.036.38.29.38.52 0 .065-.01.13-.025.195-.12.47-.563.73-1.067.73-.34 0-.697-.127-.948-.325-.265-.203-.487-.273-.695-.273-.18 0-.332.055-.43.117-.11.07-.16.143-.19.2-.017.03-.035.076-.048.12-.085.297-.305.6-1.076.6-.228 0-.476-.04-.763-.104-1.002-.222-1.97-.756-3.01-.756-.808 0-2.01.2-3.204.99-.188.127-.412.2-.636.2-.4 0-.803-.178-1.045-.547-.067-.1-.126-.208-.17-.32-.054-.143-.098-.3-.14-.44-.034-.116-.063-.21-.093-.27-.094-.186-.26-.337-.46-.422a.5.5 0 00-.19-.04c-.113 0-.24.025-.394.075l-.18.055c-.267.082-.567.15-.893.15-.618 0-1.15-.26-1.278-.73a.8.8 0 01-.027-.196c0-.23.156-.484.38-.52 2.32-.376 2.67-2.2 2.716-2.596a.37.37 0 00-.218-.354c-.715-.26-2.388-1.23-2.388-2.312 0-.215.238-.38.483-.38.147 0 .276.098.392.18.455.319 1.302.663 2.062.726.06-.294.037-.74.015-1.166l-.003-.06c-.061-1.271-.187-3.297.342-4.49C7.859 1.069 11.216.793 12.206.793z"/>
      </svg>
    ),
    copyOnly: true,
    action: url,
  },
];

// ─── SVG copy icon ─────────────────────────────────────────────────────────────

function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2"/>
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

// ─── StatCard ─────────────────────────────────────────────────────────────────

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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function InfluencerDashboardPage() {
  const { user, profile } = useAuth();
  const [influencer, setInfluencer]   = useState<Influencer | null>(null);
  const [commissions, setCommissions] = useState<InfluencerCommission[]>([]);
  const [loading, setLoading]         = useState(true);
  const [copied, setCopied]           = useState<'code' | 'link' | 'share' | null>(null);
  const [showShare, setShowShare]     = useState(false);
  const [payoutOpen, setPayoutOpen]   = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutDone, setPayoutDone]   = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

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

  function copyToClipboard(text: string, type: 'code' | 'link' | 'share') {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  // ── Computed values ───────────────────────────────────────────────────────

  const pending      = commissions.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0);
  const confirmed    = commissions.filter((c) => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);
  const paid         = commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);
  const uniqueStores = new Set(commissions.map((c) => c.vendorId)).size;

  const referralCode = influencer?.referralCode ?? '';
  const referralLink = `${BASE_URL}/vendor/register?ref=${referralCode}`;
  const recent       = commissions.slice(0, 5);

  // Tier
  const tier = getTier(paid);
  const tierProgress = tier.nextLabel
    ? Math.min(100, (paid / tier.nextAt) * 100)
    : 100;
  const tierPrevAt = tier.label === 'Platinum' ? 200000 : tier.label === 'Gold' ? 50000 : tier.label === 'Silver' ? 10000 : 0;

  // Monthly chart
  const months = getLast6Months();
  const byMonth: Record<string, number> = {};
  commissions.forEach((c) => {
    try {
      const d = c.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      byMonth[key] = (byMonth[key] ?? 0) + c.commissionAmount;
    } catch { /* ignore invalid timestamps */ }
  });
  const chartData = months.map((m) => ({ m, amt: byMonth[m] ?? 0 }));
  const maxAmt = Math.max(...chartData.map((d) => d.amt), 1);

  // Share platforms
  const shareText = `Join me on Kuxtoma, Nigeria's fastest-growing multi-vendor marketplace. Sign up as a vendor using my link:`;
  const platforms = SHARE_PLATFORMS(referralLink, shareText);

  // Payout handler
  async function handlePayoutRequest() {
    if (!influencer || !profile) return;
    setPayoutLoading(true);
    try {
      sendEmail('influencer_payout_request', {
        influencerName:   profile.displayName ?? influencer.name,
        influencerEmail:  influencer.email,
        confirmedAmount:  confirmed,
        bankName:         influencer.bankName ?? '—',
        bankAccountNumber: influencer.bankAccountNumber ?? '—',
        bankAccountName:  influencer.bankAccountName ?? '—',
      });
      setPayoutDone(true);
      toast.success('Payout request sent! Admin will process it shortly.');
    } catch {
      toast.error('Could not send payout request. Try again.');
    } finally {
      setPayoutLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <PageLoader />
      </div>
    );
  }

  const hasBankDetails = !!(influencer?.bankAccountNumber);

  return (
    <div className="space-y-6 w-full">

      {/* ── Header ── */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Dashboard</h2>
      </div>

      {/* ── Email verification banner ── */}
      {influencer && !influencer.emailVerified && (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 px-4 py-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#92400e" strokeWidth="2" className="flex-shrink-0 mt-0.5">
            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold text-amber-900">Your email is not verified.</p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              Verify your email to secure your account.{' '}
              <button
                onClick={async () => {
                  if (resendingVerification) return;
                  setResendingVerification(true);
                  try {
                    await fetch('/api/send-verification', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ uid: user?.uid, email: influencer.email, displayName: profile?.displayName, role: 'influencer' }),
                    });
                    toast.success('Verification code sent. Check your inbox.');
                  } finally {
                    setResendingVerification(false);
                  }
                }}
                disabled={resendingVerification}
                className="font-bold underline underline-offset-2 hover:text-amber-900 transition-colors disabled:opacity-50"
              >
                {resendingVerification ? 'Sending…' : 'Resend verification code'}
              </button>
            </p>
          </div>
        </div>
      )}

      {/* ── Tier badge ── */}
      <div className={`border ${tier.border} ${tier.bg} px-5 py-4 flex items-center gap-4`}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-[9px] font-bold uppercase tracking-widest ${tier.fg}`}>{tier.label} Partner</span>
            <span className={`inline-block w-2 h-2 rounded-full ${tier.bg} border-2 ${tier.border}`}/>
          </div>
          <p className="text-[11px] text-[#737373]">
            {tier.nextLabel
              ? `${fmt(paid)} earned · ${fmt(tier.nextAt - paid)} to ${tier.nextLabel}`
              : `${fmt(paid)} total earned · Top tier reached`}
          </p>
          {tier.nextLabel && (
            <div className="mt-2 h-1.5 bg-white/60 border border-white/40 rounded-full overflow-hidden">
              <div
                className={`h-full ${tier.fg.replace('text-', 'bg-')} rounded-full transition-all`}
                style={{ width: `${Math.max(2, tierProgress)}%` }}
              />
            </div>
          )}
        </div>
        <div className={`text-2xl font-bold tracking-tighter ${tier.fg}`}>
          {tier.label === 'Platinum' ? '★' : tier.label === 'Gold' ? '◆' : tier.label === 'Silver' ? '●' : '○'}
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Pending"        value={fmt(pending)}    sub="In hold period" />
        <StatCard label="Confirmed"      value={fmt(confirmed)}  sub="Ready for payout" />
        <StatCard label="Lifetime Paid"  value={fmt(paid)} />
        <StatCard label="Referred Stores" value={String(uniqueStores)} sub="Subscribed vendors" />
      </div>

      {/* ── Payout CTA ── */}
      {confirmed > 0 && (
        <div className="border border-[#E5E5E5] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">Ready for payout</p>
            <p className="text-xl font-bold tracking-tighter text-[#0A0A0A]">{fmt(confirmed)}</p>
            {!hasBankDetails && (
              <p className="text-[11px] text-amber-700 mt-0.5">
                Add your bank details in{' '}
                <Link href="/influencer/settings" className="underline font-bold">Settings</Link>{' '}
                to request a payout.
              </p>
            )}
          </div>
          {hasBankDetails ? (
            payoutDone ? (
              <div className="flex items-center gap-2 text-emerald-700">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span className="text-[10px] font-bold uppercase tracking-widest">Request sent</span>
              </div>
            ) : (
              <button
                onClick={() => setPayoutOpen(true)}
                className="flex-shrink-0 bg-accent text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-accent/80 transition-colors"
              >
                Request Payout
              </button>
            )
          ) : (
            <Link
              href="/influencer/settings"
              className="flex-shrink-0 border border-[#E5E5E5] px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#737373] hover:text-[#0A0A0A] hover:border-black transition-colors"
            >
              Add Bank Details →
            </Link>
          )}
        </div>
      )}

      {/* ── Referral tools ── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Your Referral Link</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Share this link — earn a commission when referred vendors subscribe.</p>
          </div>
          <button
            onClick={() => setShowShare(true)}
            className="flex-shrink-0 bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-widest hover:bg-accent/80 transition-colors flex items-center gap-1.5"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
            </svg>
            Share
          </button>
        </div>
        <div className="px-5 py-4 space-y-3">
          {/* Code */}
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
              {copied === 'code' ? <><CheckIcon />Copied</> : <><CopyIcon />Copy</>}
            </button>
          </div>
          {/* Link */}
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
              {copied === 'link' ? <><CheckIcon />Copied</> : <><CopyIcon />Copy</>}
            </button>
          </div>
        </div>
      </div>

      {/* ── Monthly earnings chart ── */}
      {commissions.length > 0 && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Monthly Earnings</p>
          </div>
          <div className="px-5 py-5">
            <div className="flex items-end gap-2 h-28">
              {chartData.map(({ m, amt }) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-1.5 group relative">
                  {amt > 0 && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-accent text-white text-[9px] font-bold px-2 py-1 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      {fmt(amt)}
                    </div>
                  )}
                  <div className="w-full flex items-end justify-center" style={{ height: '88px' }}>
                    <div
                      className="w-full bg-accent/70 transition-all hover:bg-accent rounded-sm"
                      style={{ height: `${Math.max(amt > 0 ? 4 : 0, (amt / maxAmt) * 88)}px` }}
                    />
                  </div>
                  <p className="text-[9px] font-bold text-[#737373]">{shortMonth(m)}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-[#AAAAAA] mt-3">Hover over a bar to see exact earnings. All commission statuses included.</p>
          </div>
        </div>
      )}

      {/* ── Recent commissions ── */}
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

      {/* ── How it works (empty state) ── */}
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

      {/* ── Share modal ── */}
      {showShare && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowShare(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-[#E5E5E5]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Share Your Referral Link</p>
              <button onClick={() => setShowShare(false)} className="text-[#737373] hover:text-[#0A0A0A] transition-colors p-1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <div className="px-5 py-4">
              <div className="grid grid-cols-5 gap-3">
                {platforms.map((p) => (
                  p.copyOnly ? (
                    <button
                      key={p.name}
                      onClick={() => { copyToClipboard(referralLink, 'share'); toast.success(`Link copied — paste into ${p.name}`); }}
                      className="flex flex-col items-center gap-1.5 group"
                      title={`Share on ${p.name}`}
                    >
                      <div
                        className="w-11 h-11 flex items-center justify-center rounded-full transition-opacity group-hover:opacity-80"
                        style={{ backgroundColor: p.bg }}
                      >
                        {p.icon}
                      </div>
                      <p className="text-[8px] font-bold uppercase tracking-wide text-[#737373] text-center leading-tight">{p.name}</p>
                    </button>
                  ) : (
                    <a
                      key={p.name}
                      href={p.action}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col items-center gap-1.5 group"
                      title={`Share on ${p.name}`}
                      onClick={() => setShowShare(false)}
                    >
                      <div
                        className="w-11 h-11 flex items-center justify-center rounded-full transition-opacity group-hover:opacity-80"
                        style={{ backgroundColor: p.bg }}
                      >
                        {p.icon}
                      </div>
                      <p className="text-[8px] font-bold uppercase tracking-wide text-[#737373] text-center leading-tight">{p.name}</p>
                    </a>
                  )
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-[#E5E5E5]">
                <div className="flex items-center gap-2 bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2">
                  <p className="flex-1 text-[10px] font-mono text-[#737373] truncate">{referralLink}</p>
                  <button
                    onClick={() => copyToClipboard(referralLink, 'share')}
                    className="flex-shrink-0 flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  >
                    {copied === 'share' ? <><CheckIcon />Copied</> : <><CopyIcon />Copy</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Payout request modal ── */}
      {payoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-4"
          onClick={() => setPayoutOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-[#E5E5E5]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Request Payout</p>
              <button onClick={() => setPayoutOpen(false)} className="text-[#737373] hover:text-[#0A0A0A] p-1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <div className="px-5 py-5 space-y-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-1">Amount to be paid out</p>
                <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{fmt(confirmed)}</p>
              </div>
              <div className="bg-[#F5F5F5] border border-[#E5E5E5] px-4 py-3 space-y-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Bank Details</p>
                <p className="text-sm font-bold text-[#0A0A0A]">{influencer?.bankAccountName}</p>
                <p className="text-[11px] text-[#737373]">{influencer?.bankAccountNumber} · {influencer?.bankName}</p>
              </div>
              <p className="text-[11px] text-[#737373] leading-relaxed">
                This request will be sent to admin. Payouts are processed within 3–5 business days.
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#E5E5E5] flex gap-3">
              <button
                onClick={() => setPayoutOpen(false)}
                className="flex-1 border border-[#E5E5E5] py-2.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] hover:border-black transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => { await handlePayoutRequest(); setPayoutOpen(false); }}
                disabled={payoutLoading}
                className="flex-1 bg-accent text-white py-2.5 text-[10px] font-bold uppercase tracking-widest hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {payoutLoading && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                Confirm Request
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
