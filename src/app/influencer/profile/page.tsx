'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencer, updateInfluencer, getInfluencerCommissionsByInfluencer } from '../../../lib/firestore';
import type { Influencer, InfluencerCommission } from '../../../lib/types';
import Link from 'next/link';
import toast from 'react-hot-toast';

function getTier(paid: number) {
  if (paid >= 200000) return { label: 'Platinum', fg: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200' };
  if (paid >= 50000)  return { label: 'Gold',     fg: 'text-amber-600',  bg: 'bg-amber-50',  border: 'border-amber-200' };
  if (paid >= 10000)  return { label: 'Silver',   fg: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200' };
  return { label: 'Bronze', fg: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' };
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
        <span className="w-5 h-5 border-2 border-[#0A0A0A] border-t-transparent animate-spin" />
      </div>
    );
  }

  const paid = commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);
  const tier = getTier(paid);
  const initials = (influencer?.name ?? profile?.email ?? '??').slice(0, 2).toUpperCase();
  const joinedYear = influencer?.createdAt ? new Date(influencer.createdAt.toDate()).getFullYear() : '—';

  return (
    <div className="space-y-6 w-full max-w-lg">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Profile</h2>
      </div>

      {/* ── Avatar + identity ── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-6 flex items-center gap-5">
          <div className="w-16 h-16 bg-accent flex items-center justify-center flex-shrink-0">
            <span className="text-xl font-bold text-white">{initials}</span>
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold tracking-tighter text-[#0A0A0A] truncate">{influencer?.name ?? '—'}</p>
            <p className="text-[11px] text-[#737373] truncate">{influencer?.email}</p>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${tier.bg} ${tier.fg} ${tier.border}`}>
                {tier.label} Partner
              </span>
              <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${
                influencer?.status === 'active'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]'
              }`}>
                {influencer?.status ?? '—'}
              </span>
              {influencer?.emailVerified && (
                <span className="inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border bg-blue-50 text-blue-700 border-blue-200">
                  Verified
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Info rows */}
        <div className="border-t border-[#E5E5E5] divide-y divide-[#E5E5E5]">
          {[
            { label: 'Referral Code', value: influencer?.referralCode ?? '—', mono: true },
            { label: 'Phone',         value: influencer?.phone || '—' },
            { label: 'Member since',  value: String(joinedYear) },
          ].map(({ label, value, mono }) => (
            <div key={label} className="px-5 py-3 flex items-center justify-between gap-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] flex-shrink-0">{label}</p>
              <p className={`text-sm text-[#0A0A0A] text-right ${mono ? 'font-mono font-bold' : ''}`}>{value}</p>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-[#E5E5E5]">
          {!editing ? (
            <button
              onClick={() => { setEditing(true); setEditName(influencer?.name ?? ''); setEditPhone(influencer?.phone ?? ''); }}
              className="bg-accent text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-accent/80 transition-colors"
            >
              Edit Profile
            </button>
          ) : null}
        </div>
      </div>

      {/* ── Edit form ── */}
      {editing && (
        <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Edit Profile</p>
          </div>
          <div className="px-5 py-5 space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Full Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Your full name"
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Phone Number <span className="text-[#737373] normal-case tracking-normal font-normal text-[11px]">(optional)</span>
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="+234..."
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Email Address</label>
              <input
                disabled
                value={influencer?.email ?? ''}
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#737373] cursor-not-allowed"
              />
              <p className="text-[10px] text-[#AAAAAA]">Email cannot be changed.</p>
            </div>
          </div>
          <div className="px-5 py-4 border-t border-[#E5E5E5] flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="bg-accent text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center gap-2"
            >
              {saving && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="border border-[#E5E5E5] px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#737373] hover:text-[#0A0A0A] hover:border-black transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ── Quick links ── */}
      <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
        {[
          { href: '/influencer/settings', label: 'Payout Bank Details', desc: 'Manage where your commissions are sent' },
          { href: '/influencer/commissions', label: 'Commission History', desc: 'View all your referral earnings' },
          { href: '/influencer/support', label: 'Get Support', desc: 'Contact us with questions or issues' },
        ].map(({ href, label, desc }) => (
          <Link key={href} href={href} className="flex items-center justify-between px-5 py-4 hover:bg-[#F9F9F9] transition-colors group">
            <div>
              <p className="text-sm font-bold text-[#0A0A0A]">{label}</p>
              <p className="text-[11px] text-[#737373] mt-0.5">{desc}</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="2" className="flex-shrink-0 group-hover:stroke-[#0A0A0A] transition-colors">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </Link>
        ))}
      </div>
    </div>
  );
}
