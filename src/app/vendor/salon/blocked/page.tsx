'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getBlockedSlots, addBlockedSlot, deleteBlockedSlot } from '../../../../lib/firestore';
import type { BlockedSlot } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import toast from 'react-hot-toast';

type Draft = { date: string; from: string; to: string; reason: string; fullDay: boolean };
const today = new Date().toISOString().split('T')[0];
const EMPTY: Draft = { date: today, from: '', to: '', reason: '', fullDay: true };

export default function BlockedDatesPage() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [slots, setSlots] = useState<BlockedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setSlots(await getBlockedSlots(s.id));
      setLoading(false);
    });
  }, [user]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.date) { toast.error('Date is required.'); return; }
    if (!draft.fullDay && (!draft.from || !draft.to)) { toast.error('Specify start and end time for a partial block.'); return; }
    setSaving(true);
    try {
      const payload = {
        date: draft.date,
        from: draft.fullDay ? undefined : draft.from,
        to: draft.fullDay ? undefined : draft.to,
        reason: draft.reason.trim() || undefined,
      };
      const id = await addBlockedSlot(storeId, payload);
      setSlots((p) => [...p, { id, storeId, ...payload } as BlockedSlot].sort((a, b) => a.date.localeCompare(b.date)));
      setDraft(EMPTY);
      setShowForm(false);
      toast.success('Date blocked');
    } catch {
      toast.error('Failed to block date.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slot: BlockedSlot) {
    setDeleting(slot.id);
    try {
      await deleteBlockedSlot(storeId, slot.id);
      setSlots((p) => p.filter((s) => s.id !== slot.id));
      toast.success('Unblocked');
    } catch {
      toast.error('Failed to remove block.');
    } finally {
      setDeleting('');
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  const upcoming = slots.filter((s) => s.date >= today);
  const past = slots.filter((s) => s.date < today);

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Salon</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Blocked Dates</h2>
        </div>
        <Button onClick={() => setShowForm(true)}>+ Block Date</Button>
      </div>

      {showForm && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Block a Date or Time Slot</p>
            <button onClick={() => setShowForm(false)} className="text-[#737373] hover:text-[#0A0A0A]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <form onSubmit={handleAdd}>
            <div className="px-6 py-5 space-y-4">
              <Input label="Date" type="date" required value={draft.date} onChange={(e) => setDraft(p => ({ ...p, date: e.target.value }))} />
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.fullDay}
                  onChange={(e) => setDraft(p => ({ ...p, fullDay: e.target.checked }))}
                  className="w-3.5 h-3.5"
                />
                <span className="text-xs text-[#737373]">Block entire day (no appointments)</span>
              </label>
              {!draft.fullDay && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">From</label>
                    <input type="time" value={draft.from} onChange={(e) => setDraft(p => ({ ...p, from: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">To</label>
                    <input type="time" value={draft.to} onChange={(e) => setDraft(p => ({ ...p, to: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black" />
                  </div>
                </div>
              )}
              <Input label="Reason (optional)" placeholder="e.g. Public holiday, vacation..." value={draft.reason} onChange={(e) => setDraft(p => ({ ...p, reason: e.target.value }))} />
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center gap-3">
              <Button type="submit" loading={saving}>Block Date</Button>
              <button type="button" onClick={() => setShowForm(false)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A]">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {upcoming.length === 0 && !showForm && (
        <div className="border border-dashed border-[#E5E5E5] px-6 py-8 text-center">
          <p className="text-sm font-bold text-[#0A0A0A] mb-1">No upcoming blocked dates</p>
          <p className="text-xs text-[#737373]">Block specific days or time slots to prevent customers from booking.</p>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          <div className="px-5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Upcoming Blocks</p>
          </div>
          {upcoming.map((slot) => (
            <div key={slot.id} className="px-5 py-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[#0A0A0A]">
                  {new Date(slot.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                <p className="text-xs text-[#737373]">
                  {slot.from ? `${slot.from} – ${slot.to}` : 'Full day'}
                  {slot.reason ? ` · ${slot.reason}` : ''}
                </p>
              </div>
              <button
                onClick={() => handleDelete(slot)}
                disabled={deleting === slot.id}
                className="text-[10px] font-bold uppercase tracking-widest text-red-600 border border-red-200 px-2.5 py-1.5 hover:bg-red-50 transition-colors disabled:opacity-40"
              >
                {deleting === slot.id ? '...' : 'Remove'}
              </button>
            </div>
          ))}
        </div>
      )}

      {past.length > 0 && (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          <div className="px-5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Past Blocks</p>
          </div>
          {past.map((slot) => (
            <div key={slot.id} className="px-5 py-3 flex items-center justify-between opacity-50">
              <div>
                <p className="text-sm font-bold text-[#0A0A0A]">
                  {new Date(slot.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                <p className="text-xs text-[#737373]">
                  {slot.from ? `${slot.from} – ${slot.to}` : 'Full day'}
                  {slot.reason ? ` · ${slot.reason}` : ''}
                </p>
              </div>
              <button onClick={() => handleDelete(slot)} disabled={deleting === slot.id} className="text-[10px] text-red-400 border border-red-200 px-2 py-1 disabled:opacity-40">
                {deleting === slot.id ? '...' : 'Remove'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
