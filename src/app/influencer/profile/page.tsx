'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencer, updateInfluencer, getInfluencerCommissionsByInfluencer } from '../../../lib/firestore';
import type { Influencer, InfluencerCommission } from '../../../lib/types';
import Link from 'next/link';
import toast from 'react-hot-toast';
import PageLoader from '../../../components/PageLoader';

function getTier(paid: number) {
  if (paid >= 200000) return { label: 'Platinum', fg: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200' };
  if (paid >= 50000)  return { label: 'Gold',     fg: 'text-warning-strong',  bg: 'bg-warning/10',  border: 'border-warning/30' };
  if (paid >= 10000)  return { label: 'Silver',   fg: 'text-accent-strong',   bg: 'bg-accent/10',   border: 'border-accent/30' };
  return { label: 'Bronze', fg: 'text-warning-strong', bg: 'bg-warning/10', border: 'border-warning/30' };
}

export default function InfluencerProfilePage() {
  const { user, profile } = useAuth();
  const [influencer, setInfluencer]     = useState<Influencer | null>(null);
  const [commissions, setCommissions]   = useState<InfluencerCommission[]>([]);
  const [loading, setLoading]           = useState(true);
  const [editing, setEditing]           = useState(false);
  const [saving, setSaving]             = useState(false);

  const [editName,  setEditName]  = useState('');
  const [editPhone, setEditPhone] = useState('');

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getInfluencer(user.uid),
      getInfluencerCommissionsByInfluencer(user.uid),
    ]).then(([inf, comms]) => {
      setInfluencer(inf);
      setCommissions(comms);
      if (inf) { setEditName(inf.name); setEditPhone(inf.phone ?? ''); }
    }).catch(() => toast.error('Failed to load profile.'))
      .finally(() => setLoading(false));
  }, [user]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user || !influencer) return;
    if (!editName.trim()) { toast.error('Name is required.'); return; }
    setSaving(true);
    try {
      await updateInfluencer(user.uid, {
        name:  editName.trim(),
        phone: editPhone.trim() || undefined,
      });
      setInfluencer((p) => p ? { ...p, name: editName.trim(), phone: editPhone.trim() || undefined } : p);
      setEditing(false);
      toast.success('Profile updated.');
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

  const paid = commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);
  const tier = getTier(paid);
  const initials = (influencer?.name ?? profile?.email ?? '??').slice(0, 2).toUpperCase();
  const joinedYear = influencer?.createdAt ? new Date(influencer.createdAt.toDate()).getFullYear() : '—';

  return (
    <div className="w-full max-w-lg space-y-6">
      <div>
        <p className="field-label mb-1">Partner Portal</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Profile</h2>
      </div>

      {/* ── Avatar + identity ── */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="flex items-center gap-5 px-5 py-6">
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-accent">
            <span className="text-xl font-medium text-white">{initials}</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-medium tracking-tight text-ink">{influencer?.name ?? '—'}</p>
            <p className="truncate text-[0.75rem] text-muted">{influencer?.email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium ${tier.bg} ${tier.fg} ${tier.border}`}>
                {tier.label} Partner
              </span>
              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium ${
                influencer?.status === 'active'
                  ? 'bg-success/10 text-success-strong border-success/30'
                  : 'bg-soft text-muted border-hairline'
              }`}>
                {influencer?.status ?? '—'}
              </span>
              {influencer?.emailVerified && (
                <span className="inline-block rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[0.6875rem] font-medium text-accent-strong">
                  Verified
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Info rows */}
        <div className="divide-y divide-hairline border-t border-hairline">
          {[
            { label: 'Referral Code', value: influencer?.referralCode ?? '—', mono: true },
            { label: 'Phone',         value: influencer?.phone || '—' },
            { label: 'Member since',  value: String(joinedYear) },
          ].map(({ label, value, mono }) => (
            <div key={label} className="flex items-center justify-between gap-4 px-5 py-3">
              <p className="field-label flex-shrink-0">{label}</p>
              <p className={`text-right text-sm text-ink ${mono ? 'font-mono font-medium' : 'font-medium'}`}>{value}</p>
            </div>
          ))}
        </div>

        <div className="border-t border-hairline px-5 py-4">
          {!editing ? (
            <button
              onClick={() => { setEditing(true); setEditName(influencer?.name ?? ''); setEditPhone(influencer?.phone ?? ''); }}
              className="rounded-full bg-ink px-6 py-2.5 text-[0.75rem] font-medium text-page transition-colors hover:opacity-90"
            >
              Edit Profile
            </button>
          ) : null}
        </div>
      </div>

      {/* ── Edit form ── */}
      {editing && (
        <form onSubmit={handleSave} className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label">Edit Profile</p>
          </div>
          <div className="space-y-4 px-5 py-5">
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">Full Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">
                Phone Number <span className="text-[0.75rem] font-normal normal-case tracking-normal text-muted">(optional)</span>
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="+234"
                className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="field-label">Email Address</label>
              <input
                disabled
                value={influencer?.email ?? ''}
                className="w-full cursor-not-allowed rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-muted"
              />
              <p className="text-[0.75rem] text-muted">Email cannot be changed.</p>
            </div>
          </div>
          <div className="flex gap-3 border-t border-hairline px-5 py-4">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-[0.75rem] font-medium text-page transition-colors hover:opacity-90 disabled:opacity-40"
            >
              {saving && <span className="h-3 w-3 animate-spin border-2 border-page border-t-transparent" />}
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-full border border-hairline px-6 py-2.5 text-[0.75rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ── Quick links ── */}
      <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
        {[
          { href: '/influencer/settings', label: 'Payout Bank Details', desc: 'Manage where your commissions are sent' },
          { href: '/influencer/commissions', label: 'Commission History', desc: 'View all your referral earnings' },
          { href: '/influencer/support', label: 'Get Support', desc: 'Contact us with questions or issues' },
        ].map(({ href, label, desc }) => (
          <Link key={href} href={href} className="group flex items-center justify-between px-5 py-4 transition-colors hover:bg-soft">
            <div>
              <p className="text-sm font-medium text-ink">{label}</p>
              <p className="mt-0.5 text-[0.75rem] text-muted">{desc}</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 text-muted transition-colors group-hover:text-ink">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </Link>
        ))}
      </div>
    </div>
  );
}
