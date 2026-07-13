'use client';

import { useEffect, useState, useMemo } from 'react';
import { getAllStores } from '../../../lib/firestore';
import type { Store } from '../../../lib/types';
import Button from '../../../components/Button';
import { auth } from '../../../../config/firebase';
import toast from 'react-hot-toast';

const PLANS = ['starter', 'growth', 'premium', 'enterprise'] as const;
const PLAN_LABELS: Record<string, string> = {
  starter: 'Starter', growth: 'Growth', premium: 'Premium', enterprise: 'Enterprise',
};
const CATEGORIES = [
  'Fashion & Apparel', 'Electronics', 'Food & Beverages', 'Health & Beauty',
  'Home & Garden', 'Sports & Outdoors', 'Books & Education', 'Arts & Crafts', 'Other',
];

type FilterMode = 'all' | 'plan' | 'category' | 'individual';

export default function BroadcastsPage() {
  const [stores, setStores]   = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [sending, setSending] = useState(false);

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [filterMode, setFilterMode]         = useState<FilterMode>('all');
  const [selectedPlans, setSelectedPlans]   = useState<Set<string>>(new Set(PLANS));
  const [selectedCats, setSelectedCats]     = useState<Set<string>>(new Set(CATEGORIES));
  const [selectedIds, setSelectedIds]       = useState<Set<string>>(new Set());
  const [search, setSearch]                 = useState('');
  const [lastSent, setLastSent]             = useState<{ count: number; at: string } | null>(null);

  useEffect(() => {
    getAllStores()
      .then((s) => { setStores(s.filter((x) => x.status === 'approved')); setLoadingStores(false); })
      .catch(() => { toast.error('Failed to load vendors'); setLoadingStores(false); });
  }, []);

  const recipients = useMemo<Store[]>(() => {
    switch (filterMode) {
      case 'all':        return stores;
      case 'plan':       return stores.filter((s) => selectedPlans.has(s.plan ?? 'starter'));
      case 'category':   return stores.filter((s) => selectedCats.has(s.category));
      case 'individual': return stores.filter((s) => selectedIds.has(s.id));
    }
  }, [stores, filterMode, selectedPlans, selectedCats, selectedIds]);

  const searchResults = useMemo<Store[]>(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter((s) =>
      s.name.toLowerCase().includes(q) || s.vendorEmail.toLowerCase().includes(q)
    );
  }, [stores, search]);

  function togglePlan(p: string) {
    setSelectedPlans((prev) => { const n = new Set(prev); n.has(p) ? n.delete(p) : n.add(p); return n; });
  }
  function toggleCat(c: string) {
    setSelectedCats((prev) => { const n = new Set(prev); n.has(c) ? n.delete(c) : n.add(c); return n; });
  }
  function toggleStore(id: string) {
    setSelectedIds((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAllVisible() {
    const visibleIds = searchResults.map((s) => s.id);
    const allSelected = visibleIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (allSelected) { visibleIds.forEach((id) => n.delete(id)); }
      else             { visibleIds.forEach((id) => n.add(id)); }
      return n;
    });
  }

  async function handleSend() {
    if (!subject.trim()) { toast.error('Subject is required'); return; }
    if (!message.trim()) { toast.error('Message body is required'); return; }
    if (recipients.length === 0) { toast.error('No recipients match the selected filter'); return; }

    setSending(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          subject: subject.trim(),
          message: message.trim(),
          recipients: recipients.map((s) => ({ email: s.vendorEmail, storeName: s.name })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to send');

      setLastSent({ count: data.sent, at: new Date().toLocaleTimeString() });
      toast.success(`Broadcast sent to ${data.sent} vendor${data.sent !== 1 ? 's' : ''}`);
      setSubject('');
      setMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send emails');
    } finally {
      setSending(false);
    }
  }

  const allVisibleSelected =
    searchResults.length > 0 && searchResults.every((s) => selectedIds.has(s.id));

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Marketing</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Vendor Broadcasts</h2>
        <p className="text-sm text-[#737373] mt-1">Send email announcements to vendors on the platform.</p>
      </div>

      {lastSent && (
        <div className="border border-green-200 bg-green-50 px-5 py-4 flex items-center gap-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          <p className="text-sm font-bold text-green-700">
            Last broadcast sent to {lastSent.count} vendor{lastSent.count !== 1 ? 's' : ''} at {lastSent.at}
          </p>
        </div>
      )}

      {/* ── Compose ─────────────────────────────────────────────────────────── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Compose Message</p>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Subject</label>
            <input
              type="text"
              placeholder="e.g. Important update from Kuxtoma"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Message</label>
            <textarea
              placeholder="Write your message here..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={7}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors resize-y"
            />
            <p className="text-[11px] text-[#737373]">Each email will be personalised with the vendor&apos;s store name.</p>
          </div>
        </div>
      </div>

      {/* ── Recipients ──────────────────────────────────────────────────────── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recipients</p>
        </div>
        <div className="px-6 py-5 space-y-5">
          {/* Mode buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([
              ['all',        'All Vendors'],
              ['plan',       'By Plan'],
              ['category',   'By Business Type'],
              ['individual', 'Select Individually'],
            ] as [FilterMode, string][]).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                  filterMode === mode
                    ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                    : 'bg-white text-[#737373] border-[#E5E5E5] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* All vendors summary */}
          {filterMode === 'all' && (
            <div className="flex items-center gap-2 text-sm text-[#737373]">
              <span className="font-bold text-[#0A0A0A]">{stores.length}</span> approved vendor{stores.length !== 1 ? 's' : ''} will receive this email.
            </div>
          )}

          {/* Plan filter */}
          {filterMode === 'plan' && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Select Plans</p>
              <div className="flex flex-wrap gap-2">
                {PLANS.map((plan) => {
                  const count   = stores.filter((s) => (s.plan ?? 'starter') === plan).length;
                  const checked = selectedPlans.has(plan);
                  return (
                    <button
                      key={plan}
                      onClick={() => togglePlan(plan)}
                      className={`flex items-center gap-1.5 px-3 py-2 border text-[11px] font-bold uppercase tracking-widest transition-colors ${
                        checked
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white text-[#737373] border-[#E5E5E5] hover:border-[#0A0A0A]'
                      }`}
                    >
                      {checked && (
                        <svg width="9" height="7" viewBox="0 0 12 10" fill="none">
                          <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="square"/>
                        </svg>
                      )}
                      {PLAN_LABELS[plan]} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category filter */}
          {filterMode === 'category' && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Select Business Types</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const count   = stores.filter((s) => s.category === cat).length;
                  const checked = selectedCats.has(cat);
                  return (
                    <button
                      key={cat}
                      onClick={() => toggleCat(cat)}
                      className={`flex items-center gap-1.5 px-3 py-2 border text-[11px] font-bold uppercase tracking-widest transition-colors ${
                        checked
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white text-[#737373] border-[#E5E5E5] hover:border-[#0A0A0A]'
                      }`}
                    >
                      {checked && (
                        <svg width="9" height="7" viewBox="0 0 12 10" fill="none">
                          <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="square"/>
                        </svg>
                      )}
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Individual selection */}
          {filterMode === 'individual' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Search by store name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="flex-1 border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
                />
                <button
                  onClick={toggleAllVisible}
                  className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors whitespace-nowrap flex-shrink-0"
                >
                  {allVisibleSelected ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              <div className="border border-[#E5E5E5] divide-y divide-[#E5E5E5] max-h-64 overflow-y-auto">
                {loadingStores ? (
                  <div className="px-4 py-8 text-sm text-center text-[#737373]">Loading vendors…</div>
                ) : searchResults.length === 0 ? (
                  <div className="px-4 py-8 text-sm text-center text-[#737373]">No vendors found.</div>
                ) : searchResults.map((s) => {
                  const checked = selectedIds.has(s.id);
                  return (
                    <button
                      key={s.id}
                      onClick={() => toggleStore(s.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                        checked ? 'bg-[#F5F5F5]' : 'hover:bg-[#FAFAFA]'
                      }`}
                    >
                      {/* Checkbox */}
                      <div
                        className={`w-4 h-4 flex-shrink-0 border flex items-center justify-center transition-colors ${
                          checked ? 'bg-accent border-accent' : 'border-[#D5D5D5]'
                        }`}
                      >
                        {checked && (
                          <svg width="8" height="6" viewBox="0 0 12 10" fill="none">
                            <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="square"/>
                          </svg>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#0A0A0A] truncate">{s.name}</p>
                        <p className="text-[11px] text-[#737373] truncate">{s.vendorEmail}</p>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] flex-shrink-0 capitalize">
                        {s.plan ?? 'starter'}
                      </span>
                    </button>
                  );
                })}
              </div>
              {selectedIds.size > 0 && (
                <p className="text-[11px] text-[#737373]">
                  <span className="font-bold text-[#0A0A0A]">{selectedIds.size}</span> vendor{selectedIds.size !== 1 ? 's' : ''} selected
                </p>
              )}
            </div>
          )}

          {/* Footer: count + send */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#E5E5E5]">
            <div>
              <p className="text-sm text-[#737373]">
                <span className="font-bold text-[#0A0A0A] text-base">{recipients.length}</span>{' '}
                vendor{recipients.length !== 1 ? 's' : ''} will receive this email
              </p>
              {loadingStores && (
                <p className="text-[11px] text-[#AAAAAA] mt-0.5">Loading vendor list…</p>
              )}
            </div>
            <Button
              onClick={handleSend}
              loading={sending}
              disabled={recipients.length === 0 || !subject.trim() || !message.trim() || sending}
            >
              Send to {recipients.length} Vendor{recipients.length !== 1 ? 's' : ''}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
