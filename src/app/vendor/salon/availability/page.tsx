'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getSalonAvailability, saveSalonAvailability } from '../../../../lib/firestore';
import type { DayAvailability, SalonAvailability } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import toast from 'react-hot-toast';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
type Day = typeof DAYS[number];

const DEFAULT_DAY: DayAvailability = { open: true, from: '09:00', to: '18:00' };
const WEEKEND_DAY: DayAvailability = { open: false, from: '09:00', to: '17:00' };

function defaultAvailability(): Omit<SalonAvailability, 'storeId' | 'updatedAt'> {
  return {
    monday:    { ...DEFAULT_DAY },
    tuesday:   { ...DEFAULT_DAY },
    wednesday: { ...DEFAULT_DAY },
    thursday:  { ...DEFAULT_DAY },
    friday:    { ...DEFAULT_DAY },
    saturday:  { ...WEEKEND_DAY },
    sunday:    { open: false, from: '10:00', to: '16:00' },
    slotIntervalMinutes: 30,
    bufferMinutes: 10,
    depositPercent: 0,
    maxAdvanceBookingDays: 30,
  };
}

export default function SalonAvailabilityPage() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avail, setAvail] = useState<Omit<SalonAvailability, 'storeId' | 'updatedAt'>>(defaultAvailability());

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      const a = await getSalonAvailability(s.id);
      if (a) {
        const { storeId: _, updatedAt: __, ...rest } = a;
        setAvail(rest);
      }
      setLoading(false);
    });
  }, [user]);

  function updateDay(day: Day, patch: Partial<DayAvailability>) {
    setAvail((p) => ({ ...p, [day]: { ...p[day], ...patch } }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSalonAvailability(storeId, avail);
      toast.success('Availability saved');
    } catch {
      toast.error('Failed to save availability.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Salon</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Availability</h2>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Working hours per day */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Working Hours</p>
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {DAYS.map((day) => {
              const d = avail[day];
              return (
                <div key={day} className="px-6 py-3 flex items-center gap-4">
                  <div className="w-24 flex-shrink-0">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <div
                        className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${d.open ? 'bg-black' : 'bg-[#E5E5E5]'}`}
                        onClick={() => updateDay(day, { open: !d.open })}
                      >
                        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform ${d.open ? 'translate-x-4' : 'translate-x-0.5'}`} />
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] capitalize">{day.slice(0, 3)}</span>
                    </label>
                  </div>
                  {d.open ? (
                    <div className="flex items-center gap-3 flex-1">
                      <input
                        type="time"
                        value={d.from}
                        onChange={(e) => updateDay(day, { from: e.target.value })}
                        className="border border-[#E5E5E5] px-3 py-2 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
                      />
                      <span className="text-xs text-[#737373]">to</span>
                      <input
                        type="time"
                        value={d.to}
                        onChange={(e) => updateDay(day, { to: e.target.value })}
                        className="border border-[#E5E5E5] px-3 py-2 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-[#737373]">Closed</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Slot settings */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Booking Settings</p>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Slot Interval (minutes)</label>
                <select
                  value={avail.slotIntervalMinutes}
                  onChange={(e) => setAvail(p => ({ ...p, slotIntervalMinutes: Number(e.target.value) }))}
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
                >
                  {[15, 30, 45, 60].map((v) => <option key={v} value={v}>{v} min</option>)}
                </select>
              </div>
              <Input
                label="Buffer between appointments (min)"
                type="number"
                value={String(avail.bufferMinutes)}
                onChange={(e) => setAvail(p => ({ ...p, bufferMinutes: Number(e.target.value) }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Deposit % (0 = pay at salon)"
                type="number"
                value={String(avail.depositPercent)}
                onChange={(e) => setAvail(p => ({ ...p, depositPercent: Math.min(100, Math.max(0, Number(e.target.value))) }))}
              />
              <Input
                label="Max advance booking (days)"
                type="number"
                value={String(avail.maxAdvanceBookingDays)}
                onChange={(e) => setAvail(p => ({ ...p, maxAdvanceBookingDays: Number(e.target.value) }))}
              />
            </div>
          </div>
        </div>

        <Button type="submit" loading={saving}>Save Availability</Button>
      </form>
    </div>
  );
}
