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

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="field-label mb-1">Salon</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Availability</h2>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Working hours per day */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-6 py-4">
            <p className="field-label text-ink">Working Hours</p>
          </div>
          <div className="divide-y divide-hairline">
            {DAYS.map((day) => {
              const d = avail[day];
              return (
                <div key={day} className="flex items-center gap-4 px-6 py-3">
                  <div className="w-24 flex-shrink-0">
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <div
                        className={`relative h-5 w-9 flex-shrink-0 rounded-full transition-colors ${d.open ? 'bg-ink' : 'bg-hairline'}`}
                        onClick={() => updateDay(day, { open: !d.open })}
                      >
                        <div className={`absolute top-0.5 h-4 w-4 rounded-full bg-page transition-transform ${d.open ? 'translate-x-4' : 'translate-x-0.5'}`} />
                      </div>
                      <span className="text-[0.8125rem] font-medium capitalize text-ink">{day.slice(0, 3)}</span>
                    </label>
                  </div>
                  {d.open ? (
                    <div className="flex flex-1 items-center gap-3">
                      <input
                        type="time"
                        value={d.from}
                        onChange={(e) => updateDay(day, { from: e.target.value })}
                        className="rounded-ui border border-hairline bg-soft px-3 py-2 text-sm focus:border-ink focus:outline-none"
                      />
                      <span className="text-xs text-muted">to</span>
                      <input
                        type="time"
                        value={d.to}
                        onChange={(e) => updateDay(day, { to: e.target.value })}
                        className="rounded-ui border border-hairline bg-soft px-3 py-2 text-sm focus:border-ink focus:outline-none"
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-muted">Closed</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Slot settings */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-6 py-4">
            <p className="field-label text-ink">Booking Settings</p>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="field-label text-ink">Slot Interval (minutes)</label>
                <select
                  value={avail.slotIntervalMinutes}
                  onChange={(e) => setAvail(p => ({ ...p, slotIntervalMinutes: Number(e.target.value) }))}
                  className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm focus:border-ink focus:outline-none"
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
